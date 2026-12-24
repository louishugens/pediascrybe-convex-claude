"use client"

// useDraft: autosave for one clinical form, next to useSafeForm:
//
//   const draft = useDraft({
//     formType: "prescription", patientId, targetId: appointment?._id,
//     values, dirty,
//     restore: (v) => form.reset({ ...empty, ...v }, { keepDefaultValues: true }),
//     startOver: () => form.reset(initialValues()),
//   })
//   const { formRef, busy, submit } = useSafeForm({ ..., draft })
//   ...
//   <DraftRestoreBanner draft={draft} formType="prescription" />  // top of the form
//   <DraftSavedIndicator draft={draft} />                         // under the save button
//
// Autosave runs about 2 s after the last change, and at once on blur, tab
// hidden, page hide and when Next.js hides the page. The device copy
// (IndexedDB) is written first; the server copy (Convex `drafts`) follows when
// online. useSafeForm deletes both after a successful save.
//
// Next.js keeps recent pages alive with their typed text. So the check for
// unfinished work runs each time the page is shown: text that was discarded or
// saved elsewhere in the meantime must not come back.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useConvex, useConvexAuth, useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import {
  buildPayload,
  conflictingFields,
  createDebouncer,
  draftKey,
  parsePayload,
  pickDraft,
  stableStringify,
  DRAFT_DEBOUNCE_MS,
  type DraftConflict,
  type DraftFormType,
} from "./core"
import { deviceDraftsAvailable, waitForDraftDevice } from "./device-db"
import {
  adoptServerDraft,
  forgetLocalDraft,
  getLocalDraftRow,
  markLocalDraftDeleted,
  pushDraft,
  putLocalDraft,
  type LocalDraft,
} from "./store"

type Parts = { patientId: string; formType: DraftFormType; targetId?: string }

/** The delete to push when the device holds no row (no IndexedDB). */
function tombstone(key: string, parts: Parts, reason: "saved" | "discarded"): LocalDraft {
  const now = Date.now()
  return { key, ...parts, payload: "", createdAt: now, updatedAt: now, synced: 0, deletedAt: now, deleteReason: reason }
}

/** How long to wait for the session, the device copy or the server copy. */
const WAIT_MS = 2_500

type ServerDraft = FunctionReturnType<typeof api.drafts.get>

/** The server's answer, or undefined when it does not come in time. */
function inTime(answer: Promise<ServerDraft>): Promise<ServerDraft | undefined> {
  return Promise.race([
    answer.catch(() => undefined),
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), WAIT_MS)),
  ])
}

export type DraftCandidate<T> = {
  values: Partial<T>
  updatedAt: number
  conflicts: DraftConflict[]
}

export type UseDraftOptions<T> = {
  formType: DraftFormType
  /** "" for a patient that does not exist yet */
  patientId: string
  /** The record edited or hung off (appointment, report, receipt) */
  targetId?: string | null
  /** Current form values */
  values: T
  /** The form differs from how it opened: only then is there something to keep */
  dirty: boolean
  /** Put unfinished values back into the form; the form must stay dirty */
  restore: (values: Partial<T>) => void
  /** Put the form back to how it opens */
  startOver: () => void
  /** The page goes away: stop what still writes into the form (AI text) */
  onLeave?: () => void
  /** Edit forms: the saved values the form opened with, for the field comparison */
  base?: Record<string, unknown>
  patientName?: string
}

export type DraftController<T> = {
  /** Last autosave (ms), or null */
  savedAt: number | null
  /** "server" once the server holds the last autosave, "device" while only this device does */
  savedWhere: "server" | "device" | null
  /** Typed text is being kept: leaving the page loses nothing */
  autosaving: boolean
  /** Unfinished work that waits for the doctor's restore / start-fresh decision */
  candidate: DraftCandidate<T> | null
  acceptCandidate: () => void
  discardCandidate: () => Promise<void>
  /** Call after the record saved: deletes the unfinished copy everywhere */
  clear: () => Promise<void>
}

function resumeRequested(): boolean {
  return new URLSearchParams(window.location.search).get("draft") === "resume"
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- form values of any shape
export function useDraft<T extends Record<string, any>>(options: UseDraftOptions<T>): DraftController<T> {
  const { formType, patientId, targetId, values, dirty, base, patientName, restore, startOver, onLeave } = options
  const { isAuthenticated } = useConvexAuth()
  const convex = useConvex()
  const markResumed = useMutation(api.drafts.markResumed)

  const parts = useMemo<Parts>(
    () => ({ patientId, formType, ...(targetId ? { targetId } : {}) }),
    [patientId, formType, targetId]
  )
  const key = draftKey(parts)
  const serverArgs = useMemo(
    () => ({
      ...(patientId ? { patientId: patientId as Id<"patients"> } : {}),
      formType,
      ...(targetId ? { targetId } : {}),
    }),
    [patientId, formType, targetId]
  )

  const serialized = stableStringify(values)
  // Latest render's inputs, for the effects and listeners below (synced
  // before any effect of the same commit reads them)
  const latest = useRef({ values, serialized, dirty, base, patientName, restore, startOver, onLeave })
  // How the form opened. The form also counts as changed while ScrybeGPT writes
  // over text the doctor did not touch: there is nothing of his to keep then.
  const opened = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!dirty) opened.current = serialized
    latest.current = { values, serialized, dirty, base, patientName, restore, startOver, onLeave }
  })

  const [phase, setPhase] = useState<"checking" | "ready">("checking")
  const [candidate, setCandidate] = useState<DraftCandidate<T> | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [savedWhere, setSavedWhere] = useState<"server" | "device" | null>(null)
  // Neither the device nor the server took the last autosave
  const [unstored, setUnstored] = useState(false)

  // Where this showing of the page stands. Autosave runs only when "ready".
  const step = useRef<"idle" | "checking" | "asking" | "ready">("idle")
  // Goes up each time the page hides: an older check must not finish
  const showing = useRef(0)
  // What the last autosave held; null when nothing is kept for this form
  const lastSaved = useRef<string | null>(null)
  // The next form state is the restored copy: already kept, not a new edit
  const restored = useRef(false)
  // After clear(): no autosave until the form is back to how it opens
  const cleared = useRef(false)
  // The device write in progress: a check or a delete must come after it
  const writing = useRef<Promise<unknown>>(Promise.resolve())

  // ---- Autosave ----
  const remove = useCallback(
    async (reason: "saved" | "discarded") => {
      lastSaved.current = null
      setSavedAt(null)
      setSavedWhere(null)
      setUnstored(false)
      const write = writing.current.then(() => markLocalDraftDeleted(parts, reason))
      writing.current = write
      await write
      void pushDraft(convex, key, tombstone(key, parts, reason))
    },
    [convex, key, parts]
  )

  const save = useCallback(async () => {
    const { serialized: snapshot, values: current, base: currentBase, patientName: name, dirty: changed } = latest.current
    if (cleared.current) return
    if (!changed || snapshot === opened.current) {
      // Back to how it opened: nothing unfinished any more
      if (lastSaved.current !== null) await remove("saved")
      return
    }
    if (snapshot === lastSaved.current) return
    lastSaved.current = snapshot
    const isLast = () => lastSaved.current === snapshot
    const now = Date.now()
    const payload = buildPayload(current, currentBase)
    const write = writing.current.then(() => putLocalDraft(parts, { payload, patientName: name, updatedAt: now }))
    writing.current = write
    const row = await write
    if (row && isLast()) {
      setSavedAt(now)
      setSavedWhere("device")
      setUnstored(false)
    }
    // No device storage (private window): the server copy carries it alone
    const where = await pushDraft(
      convex,
      key,
      row ?? { key, ...parts, payload, createdAt: now, updatedAt: now, synced: 0 }
    )
    if (!isLast()) return
    if (where === "server") {
      setSavedAt(now)
      setSavedWhere("server")
      setUnstored(false)
    } else if (!row) {
      // Kept nowhere: say nothing is saved, and let the leave question come back
      lastSaved.current = null
      setSavedAt(null)
      setSavedWhere(null)
      setUnstored(true)
    }
  }, [convex, key, parts, remove])

  // `save` only changes with the draft key, so the debouncer is stable. It
  // runs from timers and listeners only, never during render.
  // eslint-disable-next-line react-hooks/refs
  const debouncer = useMemo(() => createDebouncer(() => void save(), DRAFT_DEBOUNCE_MS), [save])

  useEffect(() => {
    if (cleared.current) {
      if (!dirty) cleared.current = false
      return
    }
    if (phase !== "ready" || candidate !== null || step.current !== "ready") return
    if (restored.current && dirty) {
      restored.current = false
      lastSaved.current = serialized
      return
    }
    if (dirty ? serialized !== lastSaved.current : lastSaved.current !== null) debouncer.schedule()
  }, [phase, candidate, serialized, dirty, debouncer])

  useEffect(() => {
    const flush = () => debouncer.flush()
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush()
    }
    document.addEventListener("focusout", flush)
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", flush)
    return () => {
      document.removeEventListener("focusout", flush)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", flush)
      // The page goes away: next page, or unmount
      debouncer.cancel()
      if (step.current === "ready" || (step.current === "checking" && lastSaved.current !== null)) void save()
      latest.current.onLeave?.()
      showing.current += 1
      step.current = "idle"
      restored.current = false
      setPhase("checking")
      setCandidate(null)
    }
  }, [debouncer, save])

  // ---- Check for unfinished work each time the page is shown ----
  const [waitOver, setWaitOver] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setWaitOver(true), WAIT_MS)
    return () => clearTimeout(id)
  }, [])

  const putBack = useCallback(
    (offer: DraftCandidate<T>, where: "server" | "device") => {
      restored.current = true
      latest.current.restore(offer.values)
      setSavedAt(offer.updatedAt)
      setSavedWhere(where)
      markResumed(serverArgs).catch(() => {})
    },
    [markResumed, serverArgs]
  )
  const candidateWhere = useRef<"server" | "device">("device")

  useEffect(() => {
    if (step.current !== "idle") return
    const online = navigator.onLine !== false
    if (online && !isAuthenticated && !waitOver) return
    step.current = "checking"
    const thisShowing = showing.current

    // Started once per showing: later dependency changes must not abandon
    // the check half-way (the phase would stay "checking" for good)
    void (async () => {
      await waitForDraftDevice(WAIT_MS)
      await writing.current
      const [local, server] = await Promise.all([
        getLocalDraftRow(parts),
        online && isAuthenticated ? inTime(convex.query(api.drafts.get, serverArgs)) : undefined,
      ])
      if (showing.current !== thisShowing) return

      const ready = () => {
        step.current = "ready"
        setPhase("ready")
      }
      const { dirty: typed, serialized: shownNow, base: baseNow, startOver: reset } = latest.current
      // Next.js showed the same page again, with text that was already kept
      const sameText = typed && lastSaved.current !== null
      const kept = pickDraft(local, server)
      const envelope = kept ? parsePayload<Partial<T>>(kept.row.payload) : null

      if (!kept || !envelope) {
        if (local && local.deletedAt === undefined && !kept) await forgetLocalDraft(key)
        if (sameText && (server !== undefined || deviceDraftsAvailable())) {
          // Discarded, or saved from another page or device: gone here too
          lastSaved.current = null
          setSavedAt(null)
          setSavedWhere(null)
          reset()
        }
        ready()
        return
      }

      const where = kept.from === "server" || local?.synced === 1 ? "server" : "device"
      if (kept.from === "server") {
        const { payload, createdAt, updatedAt, patientName: name } = kept.row
        await adoptServerDraft({ key, ...parts, ...(name ? { patientName: name } : {}), payload, createdAt, updatedAt, synced: 1 })
        if (showing.current !== thisShowing) return
      }
      const conflicts = conflictingFields(envelope.b, baseNow, envelope.v as Record<string, unknown>)

      if (stableStringify(envelope.v) === shownNow && conflicts.length === 0) {
        if (typed) {
          lastSaved.current = shownNow
          setSavedAt(kept.row.updatedAt)
          setSavedWhere(where)
        } else {
          // The same as the saved record: nothing is unfinished
          await remove("saved")
        }
        ready()
        return
      }

      if (sameText) reset()
      lastSaved.current = null
      const offer: DraftCandidate<T> = { values: envelope.v, updatedAt: kept.row.updatedAt, conflicts }
      if (resumeRequested() && conflicts.length === 0 && (!typed || sameText)) {
        putBack(offer, where)
        ready()
        return
      }
      // Two copies differ, or the doctor did not come from Resume: he decides
      candidateWhere.current = where
      step.current = "asking"
      setSavedAt(null)
      setSavedWhere(null)
      setCandidate(offer)
      setPhase("ready")
    })()
  }, [isAuthenticated, waitOver, convex, key, parts, serverArgs, putBack, remove])

  // ---- Decisions ----
  const acceptCandidate = useCallback(() => {
    if (!candidate) return
    step.current = "ready"
    setCandidate(null)
    putBack(candidate, candidateWhere.current)
  }, [candidate, putBack])

  const discardCandidate = useCallback(async () => {
    step.current = "ready"
    setCandidate(null)
    await remove("discarded")
  }, [remove])

  const clear = useCallback(async () => {
    debouncer.cancel()
    cleared.current = latest.current.dirty
    step.current = "ready"
    setCandidate(null)
    await remove("saved")
  }, [debouncer, remove])

  return {
    savedAt,
    savedWhere,
    autosaving: !unstored && candidate === null && (phase === "ready" || savedAt !== null),
    candidate,
    acceptCandidate,
    discardCandidate,
    clear,
  }
}
