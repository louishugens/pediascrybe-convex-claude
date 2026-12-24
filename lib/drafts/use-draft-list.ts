"use client"

// The doctor's unfinished drafts, merged from the server (every device) and
// this device (offline / not yet synced / too large for the server). The
// server list is skipped while signed out, and the Convex functions answer
// anyone but the author with nothing anyway.
import { useEffect, useMemo, useState } from "react"
import { useConvexAuth, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { onDeviceDraftsChange, readAllDeviceDrafts, type LocalDraft } from "./device-db"
import { draftKey, type DraftFormType } from "./core"
import { forgetLocalDraft } from "./store"

export type DraftListItem = {
  key: string
  patientId: string
  patientName: string | null
  formType: DraftFormType
  targetId: string | null
  createdAt: number
  updatedAt: number
  /** Held on this device only (not yet synced, offline, or too large) */
  deviceOnly: boolean
}

async function readLocalDrafts(): Promise<LocalDraft[]> {
  try {
    return await readAllDeviceDrafts()
  } catch {
    return []
  }
}

/** The device drafts, re-read whenever this tab writes one. */
function useLocalDrafts(enabled: boolean): LocalDraft[] | undefined {
  const [rows, setRows] = useState<LocalDraft[] | undefined>(undefined)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    const load = () => {
      void readLocalDrafts().then((next) => {
        if (alive) setRows(next)
      })
    }
    load()
    const off = onDeviceDraftsChange(load)
    return () => {
      alive = false
      off()
    }
  }, [enabled])
  return rows
}

/**
 * `undefined` while nothing is known yet; otherwise newest first.
 * Pass `patientId` to narrow to one patient.
 */
export function useDraftList(patientId?: string): DraftListItem[] | undefined {
  const { isAuthenticated: canKeep } = useConvexAuth()
  const server = useQuery(api.drafts.list, canKeep ? {} : "skip")
  const local = useLocalDrafts(canKeep)

  const merged = useMemo(() => {
    if (!canKeep) return undefined
    if (server === undefined && local === undefined) return undefined
    const byKey = new Map<string, DraftListItem>()
    const localByKey = new Map((local ?? []).map((row) => [row.key, row]))

    for (const row of server ?? []) {
      const key = draftKey({
        patientId: row.patientId ?? "",
        formType: row.formType,
        targetId: row.targetId,
      })
      const mine = localByKey.get(key)
      // Deleted on this device after the server's last edit: gone
      if (mine?.deletedAt !== undefined && mine.deletedAt >= row.updatedAt) continue
      const newerHere = mine && mine.deletedAt === undefined && mine.updatedAt > row.updatedAt
      byKey.set(key, {
        key,
        patientId: row.patientId ?? "",
        patientName: row.patientName ?? mine?.patientName ?? null,
        formType: row.formType,
        targetId: row.targetId,
        createdAt: Math.min(row.createdAt, mine?.createdAt ?? row.createdAt),
        updatedAt: newerHere ? mine!.updatedAt : row.updatedAt,
        deviceOnly: false,
      })
    }

    for (const row of local ?? []) {
      if (row.deletedAt !== undefined || byKey.has(row.key)) continue
      // Synced once but no longer on the server (saved elsewhere, expired,
      // discarded on another device): not unfinished any more
      if (row.synced === 1 && server !== undefined) continue
      byKey.set(row.key, {
        key: row.key,
        patientId: row.patientId,
        patientName: row.patientName ?? null,
        formType: row.formType,
        targetId: row.targetId ?? null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        deviceOnly: true,
      })
    }

    let items = [...byKey.values()]
    if (patientId) items = items.filter((item) => item.patientId === patientId)
    return items.sort((a, b) => b.updatedAt - a.updatedAt)
  }, [canKeep, server, local, patientId])

  // Garbage-collect device rows the server no longer holds
  useEffect(() => {
    if (!canKeep || server === undefined || !local) return
    const onServer = new Set(
      server.map((row) =>
        draftKey({ patientId: row.patientId ?? "", formType: row.formType, targetId: row.targetId })
      )
    )
    for (const row of local) {
      if (row.deletedAt === undefined && row.synced === 1 && !onServer.has(row.key)) {
        void forgetLocalDraft(row.key)
      }
    }
  }, [canKeep, server, local])

  return merged
}
