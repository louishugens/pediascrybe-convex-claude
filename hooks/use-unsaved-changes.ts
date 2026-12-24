"use client"

import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from "react"
import { unsavedChanges } from "@/lib/unsaved-changes"

/**
 * Asks before the doctor leaves the page while isDirty is true. onDiscard runs
 * when he chooses to leave: put the saved values back there, because Next.js
 * keeps recent pages alive and shows the same form when he returns.
 * asks = false: the form keeps its text in Unfinished, so nothing is asked.
 * Returns release(): call it after a successful save, before navigating.
 */
export function useUnsavedChanges(isDirty: boolean, onDiscard: () => void, asks = true) {
  const id = useId()
  const latest = useRef({ onDiscard, asks })

  useEffect(() => {
    latest.current = { onDiscard, asks }
  })

  // Next.js runs this cleanup when it hides the page, so a hidden form never
  // blocks another page.
  useEffect(() => {
    if (!isDirty) return
    return unsavedChanges.register(id, () => latest.current.onDiscard(), () => latest.current.asks)
  }, [id, isDirty])

  return useCallback(() => unsavedChanges.release(id), [id])
}

export function useHasOpenWork() {
  return useSyncExternalStore(
    unsavedChanges.subscribe,
    unsavedChanges.hasOpenWork,
    () => false
  )
}
