// Drafts buffer — pure helpers (no React, no IndexedDB, no Convex): keys,
// serialization, the payload envelope, the conflict diff, the debouncer and
// the resume links. Unit-tested in e2e/unit-draft-core.spec.ts.
import type { DraftFormType } from "@/convex/draftsSchema"

export type { DraftFormType }

/** Server cap (convex/draftsSchema.ts DRAFT_PAYLOAD_MAX_BYTES). Larger drafts stay on the device. */
export const DRAFT_PAYLOAD_MAX_BYTES = 200_000
/** Autosave delay after the last change. */
export const DRAFT_DEBOUNCE_MS = 2_000
export const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000
export const DRAFT_EXPIRING_SOON_MS = 7 * 24 * 60 * 60 * 1000

export type DraftKeyParts = {
  patientId: string
  formType: DraftFormType
  targetId?: string | null
}

/** Form types with no patient yet: their device key carries "" as the patient. */
export const PATIENTLESS: readonly DraftFormType[] = ["patient_new"]

/** The device-side primary key: one draft per (patient, form, target). */
export function draftKey({ patientId, formType, targetId }: DraftKeyParts): string {
  return `${patientId}|${formType}|${targetId ?? ""}`
}

function normalize(value: unknown): unknown {
  if (value === undefined) return undefined
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : normalize(item)))
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = normalize((value as Record<string, unknown>)[key])
      if (v !== undefined) out[key] = v
    }
    return out
  }
  return value
}

/**
 * Stable JSON of form values: keys sorted, undefined dropped, NaN/Infinity
 * as null, dates as ISO strings — so the same form state always serializes
 * to the same string (used for "did anything change" and the conflict diff).
 */
export function stableStringify(value: unknown): string {
  return JSON.stringify(normalize(value) ?? null)
}

/** The stored envelope: the draft values, plus the server values it started from. */
export type DraftEnvelope<T = Record<string, unknown>> = {
  v: T
  b?: Record<string, unknown>
}

export function buildPayload(values: unknown, base?: Record<string, unknown>): string {
  return JSON.stringify({ v: normalize(values) ?? {}, ...(base ? { b: normalize(base) } : {}) })
}

export function parsePayload<T = Record<string, unknown>>(payload: string): DraftEnvelope<T> | null {
  try {
    const parsed = JSON.parse(payload)
    if (!parsed || typeof parsed !== "object" || typeof parsed.v !== "object" || parsed.v === null) {
      return null
    }
    return parsed as DraftEnvelope<T>
  } catch {
    return null
  }
}

export function payloadTooLarge(payload: string): boolean {
  return payload.length > DRAFT_PAYLOAD_MAX_BYTES
}

/**
 * Server refusals (convex/drafts.ts) that no retry can change: the patient
 * was deleted or is not the doctor's, or the key is malformed.
 * DRAFT_NOT_AUTHOR is left out on purpose: a session that is still arming
 * or has dropped answers it too, and that one clears on its own.
 */
const PERMANENT_DRAFT_REFUSALS: readonly string[] = ["DRAFT_PATIENT_NOT_OWNED", "DRAFT_PATIENT_REQUIRED"]

/** True for a ConvexError whose code is a permanent refusal (see above). */
export function isPermanentDraftRefusal(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const data = (error as { data?: unknown }).data
  if (!data || typeof data !== "object") return false
  const code = (data as { code?: unknown }).code
  return typeof code === "string" && PERMANENT_DRAFT_REFUSALS.includes(code)
}

type DeviceCopy = { updatedAt: number; synced: 0 | 1; deletedAt?: number }

/**
 * Which copy of a draft counts: the newest of the device's and the server's.
 * `server` is null when the server holds none, undefined when it did not
 * answer. A copy deleted here is on its way out on the server too. A copy the
 * server once held and no longer has was saved or discarded on another device.
 */
export function pickDraft<L extends DeviceCopy, S extends { updatedAt: number }>(
  local: L | null,
  server: S | null | undefined
): { from: "device"; row: L } | { from: "server"; row: S } | null {
  const here = local && local.deletedAt === undefined && !(server === null && local.synced === 1) ? local : null
  const there = server && !(local?.deletedAt !== undefined && local.deletedAt >= server.updatedAt) ? server : null
  if (here && (!there || here.updatedAt >= there.updatedAt)) return { from: "device", row: here }
  return there ? { from: "server", row: there } : null
}

export type DraftConflict = { field: string; server: unknown; draft: unknown }

/**
 * Fields the server changed since the draft started: compares the server
 * values the draft was based on (`baseThen`) with the server values now
 * (`baseNow`). Each entry carries the server's current value and the
 * draft's value for that field, for the diff shown before applying.
 */
export function conflictingFields(
  baseThen: Record<string, unknown> | undefined,
  baseNow: Record<string, unknown> | undefined,
  draftValues: Record<string, unknown>
): DraftConflict[] {
  if (!baseThen || !baseNow) return []
  const fields = new Set([...Object.keys(baseThen), ...Object.keys(baseNow)])
  const out: DraftConflict[] = []
  for (const field of [...fields].sort()) {
    if (stableStringify(baseThen[field]) !== stableStringify(baseNow[field])) {
      out.push({ field, server: baseNow[field], draft: draftValues[field] })
    }
  }
  return out
}

export type Debouncer = {
  schedule: () => void
  flush: () => void
  cancel: () => void
  pending: () => boolean
}

/** Trailing debounce with an explicit flush (blur, tab hidden, unmount). */
export function createDebouncer(run: () => void, delayMs: number = DRAFT_DEBOUNCE_MS): Debouncer {
  let timer: ReturnType<typeof setTimeout> | null = null
  return {
    schedule() {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        run()
      }, delayMs)
    },
    flush() {
      if (!timer) return
      clearTimeout(timer)
      timer = null
      run()
    },
    cancel() {
      if (timer) clearTimeout(timer)
      timer = null
    },
    pending() {
      return timer !== null
    },
  }
}

export function isExpiringSoon(updatedAt: number, now: number = Date.now()): boolean {
  return updatedAt + DRAFT_TTL_MS - now <= DRAFT_EXPIRING_SOON_MS
}

/** Where "Resume" lands for each form; `draft=resume` makes the form restore at once. */
export function draftResumeHref({ patientId, formType, targetId }: DraftKeyParts): string {
  const base = `/user/patients/${patientId}`
  const q = "draft=resume"
  switch (formType) {
    case "consultation_new":
      return `${base}/add-record?${q}`
    case "consultation_edit":
      return `${base}/${targetId}/edit-appointment?${q}`
    case "prescription":
      return targetId ? `${base}/${targetId}/add-prescription?${q}` : `${base}/add-prescription?${q}`
    case "lab_order":
      return targetId ? `${base}/${targetId}/add-exams?${q}` : `${base}/add-exams?${q}`
    case "report_new":
      return `${base}/reports/create-report?${q}`
    case "report_edit":
      return `${base}/reports/${targetId}/edit-report?${q}`
    case "recommendation":
      return `${base}/${targetId}/add-recommendation?${q}`
    case "patient_new":
      return `/user/add-patient?${q}`
    case "receipt_new":
      return `${base}/receipts/create-receipt?${q}`
    case "receipt_edit":
      return `${base}/receipts/${targetId}/edit-receipt?${q}`
  }
}
