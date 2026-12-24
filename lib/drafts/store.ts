"use client"

// Drafts buffer: device store (encrypted IndexedDB, ./device-db) and its
// sync to the Convex `drafts` table. The device copy is written first,
// always; the server copy follows whenever we are online. Last write wins on
// `updatedAt` on both sides.
import type { ConvexReactClient } from "convex/react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { DRAFT_TTL_MS, draftKey, isPermanentDraftRefusal, payloadTooLarge, type DraftKeyParts } from "./core"
import {
  deleteDeviceDraft,
  getClaimedOwner,
  patchDeviceDraftMeta,
  purgeDraftDevice,
  rawDeleteDeviceDraft,
  rawReadAllDeviceDrafts,
  readAllDeviceDrafts,
  readDeviceDraft,
  readDeviceOwner,
  setClaimedOwner,
  unsyncedDeviceKeys,
  writeDeviceDraft,
  writeDeviceOwner,
  type LocalDraft,
} from "./device-db"

export type { LocalDraft }

function serverKey(draft: Pick<LocalDraft, "patientId" | "formType" | "targetId">) {
  return {
    // "" for a form with no patient yet (the add-patient form)
    ...(draft.patientId ? { patientId: draft.patientId as Id<"patients"> } : {}),
    formType: draft.formType,
    ...(draft.targetId ? { targetId: draft.targetId } : {}),
  }
}

/** The device row for a key, tombstones included, or null. */
export async function getLocalDraftRow(parts: DraftKeyParts): Promise<LocalDraft | null> {
  try {
    return await readDeviceDraft(draftKey(parts))
  } catch {
    return null
  }
}

/** Write (or overwrite) the device copy. Returns the stored row, or null when storage is unavailable. */
export async function putLocalDraft(
  parts: DraftKeyParts,
  data: { payload: string; patientName?: string; updatedAt: number },
): Promise<LocalDraft | null> {
  const key = draftKey(parts)
  try {
    const existing = await readDeviceDraft(key)
    const keepCreatedAt = existing && existing.deletedAt === undefined ? existing.createdAt : undefined
    const patientName = data.patientName ?? existing?.patientName
    const row: LocalDraft = {
      key,
      patientId: parts.patientId,
      formType: parts.formType,
      ...(parts.targetId ? { targetId: parts.targetId } : {}),
      ...(patientName ? { patientName } : {}),
      payload: data.payload,
      createdAt: keepCreatedAt ?? data.updatedAt,
      updatedAt: data.updatedAt,
      synced: 0,
      ...(payloadTooLarge(data.payload) ? { deviceOnly: 1 as const } : {}),
    }
    await writeDeviceDraft(row)
    return row
  } catch {
    return null
  }
}

/** Mirror a server draft onto the device (another device wrote it). */
export async function adoptServerDraft(row: LocalDraft): Promise<void> {
  try {
    await writeDeviceDraft({ ...row, synced: 1 })
  } catch {
    // Storage unavailable: the server copy is still there
  }
}

/** Tombstone the device copy; the server delete follows on the next push. */
export async function markLocalDraftDeleted(parts: DraftKeyParts, reason: "saved" | "discarded"): Promise<void> {
  const key = draftKey(parts)
  const now = Date.now()
  try {
    const existing = await readDeviceDraft(key)
    await writeDeviceDraft({
      key,
      patientId: parts.patientId,
      formType: parts.formType,
      ...(parts.targetId ? { targetId: parts.targetId } : {}),
      payload: "",
      createdAt: existing?.createdAt ?? now,
      updatedAt: existing?.updatedAt ?? now,
      synced: 0,
      deletedAt: now,
      // A discard outranks a later "saved" cleanup for the audit trail
      deleteReason: existing?.deleteReason === "discarded" ? "discarded" : reason,
    })
  } catch {
    // Storage unavailable: push the delete straight away instead
  }
}

/** Forget a device row outright (the server already dropped it). */
export async function forgetLocalDraft(key: string): Promise<void> {
  try {
    await deleteDeviceDraft(key)
  } catch {
    // Nothing to forget
  }
}

export type PushResult = "server" | "device" | "pending"

// One request per draft at a time. A push asked for meanwhile runs right
// after it, once, with the newest row: a delete never waits for the interval.
const running = new Map<string, Promise<PushResult>>()
const queued = new Map<string, { fallback?: LocalDraft; result: Promise<PushResult> }>()

/**
 * Push one device row to the server: an upsert, or the delete behind a
 * tombstone. Quiet by design: any failure leaves the row for the next
 * attempt (reconnect, interval, next autosave). `fallback` is the row to push
 * when the device holds nothing (no IndexedDB): server-only drafts.
 */
export function pushDraft(convex: ConvexReactClient, key: string, fallback?: LocalDraft): Promise<PushResult> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return Promise.resolve("pending")
  const current = running.get(key)
  if (!current) return startPush(convex, key, fallback)
  const next = queued.get(key)
  if (next) {
    next.fallback = fallback
    return next.result
  }
  const entry: { fallback?: LocalDraft; result: Promise<PushResult> } = {
    fallback,
    result: current.then(() => {
      queued.delete(key)
      return startPush(convex, key, entry.fallback)
    }),
  }
  queued.set(key, entry)
  return entry.result
}

function startPush(convex: ConvexReactClient, key: string, fallback?: LocalDraft): Promise<PushResult> {
  const push = pushOnce(convex, key, fallback).finally(() => {
    if (running.get(key) === push) running.delete(key)
  })
  running.set(key, push)
  return push
}

async function pushOnce(convex: ConvexReactClient, key: string, fallback?: LocalDraft): Promise<PushResult> {
  let row: LocalDraft | null = null
  try {
    row = (await readDeviceDraft(key).catch(() => null)) ?? fallback ?? null
    if (!row) return "server"
    if (row.deletedAt !== undefined) {
      await convex.mutation(api.drafts.remove, {
        ...serverKey(row),
        reason: row.deleteReason ?? "saved",
        before: row.deletedAt,
      })
      const latest = await readDeviceDraft(key).catch(() => null)
      // Only forget the tombstone if no new draft was written meanwhile
      if (latest && latest.deletedAt !== undefined) await forgetLocalDraft(key)
      return "server"
    }
    if (row.deviceOnly === 1) return "device"
    if (row.synced === 1) return "server"

    const res = await convex.mutation(api.drafts.save, {
      ...serverKey(row),
      payload: row.payload,
      updatedAt: row.updatedAt,
      createdAt: row.createdAt,
    })
    const latest = await readDeviceDraft(key).catch(() => null)
    if (!res.ok && res.reason === "TOO_LARGE") {
      if (latest && latest.updatedAt === row.updatedAt) await patchDeviceDraftMeta(key, { deviceOnly: 1 })
      return "device"
    }
    // ok, or STALE (another device holds a newer copy): either way the
    // server is settled for this version
    if (latest && latest.updatedAt === row.updatedAt && latest.deletedAt === undefined) {
      await patchDeviceDraftMeta(key, { synced: 1 })
    }
    return "server"
  } catch (error) {
    if (row && isPermanentDraftRefusal(error)) return await settleRefusedRow(key, row)
    return "pending"
  }
}

/**
 * The server refused a row for good (patient deleted, or not the doctor's): stop
 * re-sending it every minute. A delete has nothing left to do here: the
 * tombstone goes. A draft stays on this device, marked device-only like an
 * oversized one, so nothing typed is lost; a later edit of the form writes a
 * fresh row that is tried again.
 */
async function settleRefusedRow(key: string, row: LocalDraft): Promise<PushResult> {
  try {
    const latest = await readDeviceDraft(key)
    if (row.deletedAt !== undefined) {
      if (latest && latest.deletedAt !== undefined) await forgetLocalDraft(key)
      return "server"
    }
    if (latest && latest.updatedAt === row.updatedAt && latest.deletedAt === undefined) {
      await patchDeviceDraftMeta(key, { deviceOnly: 1 })
    }
  } catch {
    // Storage unavailable: nothing is retried from the device either
  }
  return "device"
}

/** Push every row the server has not seen yet (reconnect, interval). */
export async function pushAllDrafts(convex: ConvexReactClient): Promise<void> {
  let keys: string[] = []
  try {
    keys = await unsyncedDeviceKeys()
  } catch {
    return
  }
  for (const key of keys) await pushDraft(convex, key)
}

/** The doctor throws a draft away (list page, patient banner): audited server-side. */
export async function discardDraft(convex: ConvexReactClient, parts: DraftKeyParts): Promise<void> {
  await markLocalDraftDeleted(parts, "discarded")
  const key = draftKey(parts)
  await pushDraft(convex, key, {
    key,
    patientId: parts.patientId,
    formType: parts.formType,
    ...(parts.targetId ? { targetId: parts.targetId } : {}),
    payload: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    synced: 0,
    deletedAt: Date.now(),
    deleteReason: "discarded",
  })
}

/** How many forms on this device the server has not received yet (sign-out warning). */
export async function countUnsyncedDrafts(): Promise<number> {
  try {
    return (await readAllDeviceDrafts()).filter((row) => row.synced === 0 && row.deletedAt === undefined).length
  } catch {
    return 0
  }
}

/**
 * The signed-in account claims the device copy (components/drafts/drafts-sync
 * calls this once the session is known, doctor or parent alike). Rows left by
 * ANOTHER account are wiped unsent: that is the one case where an unsent
 * draft is lost. Rows of the same account stay; those past the 30-day expiry
 * go.
 */
export async function claimDraftDevice(userId: string): Promise<void> {
  if (getClaimedOwner() === userId) return
  try {
    if (getClaimedOwner() !== null) setClaimedOwner(null)
    const owner = await readDeviceOwner()
    if (owner !== userId) {
      // Someone else's rows (or rows with no owner on record): never shown, never sent
      if (owner !== null || (await rawReadAllDeviceDrafts()).length > 0) await purgeDraftDevice()
      // The browser refused to delete them: use no device copy at all
      if ((await rawReadAllDeviceDrafts()).length > 0) return
      await writeDeviceOwner(userId)
    }
    const cutoff = Date.now() - DRAFT_TTL_MS
    for (const row of await rawReadAllDeviceDrafts()) {
      if (row.updatedAt < cutoff) await rawDeleteDeviceDraft(row.key)
    }
    setClaimedOwner(userId)
  } catch {
    // No storage: nothing kept on this device either
  }
}
