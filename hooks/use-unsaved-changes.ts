"use client"

import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from "react"
import { unsavedChanges } from "@/lib/unsaved-changes"

/**
 * Asks before the doctor leaves the page while isDirty is true. onDiscard runs
 * when he chooses to leave: put the saved values back there, because Next.js
 * keeps recent pages alive and shows the same form when he returns.
 * Returns release(): call it after a successful save, before navigating.
 */
export function useUnsavedChanges(isDirty: boolean, onDiscard: () => void) {
  const id = useId()
  const discard = useRef(onDiscard)

  useEffect(() => {
    discard.current = onDiscard
  })

  // Next.js runs this cleanup when it hides the page, so a hidden form never
  // blocks another page.
  useEffect(() => {
    if (!isDirty) return
    return unsavedChanges.register(id, () => discard.current())
  }, [id, isDirty])

  return useCallback(() => unsavedChanges.release(id), [id])
}

export function useHasUnsavedChanges() {
  return useSyncExternalStore(
    unsavedChanges.subscribe,
    unsavedChanges.hasUnsavedChanges,
    () => false
  )
}
