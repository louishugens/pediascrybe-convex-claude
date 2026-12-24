"use client"

import { useEffect, useRef, useState } from "react"
import { useCompletion } from "@ai-sdk/react"
import { applySuggestion, type SuggestionMode } from "@/lib/ai-text"

/**
 * Streams an AI suggestion into a form field. The form value is the only copy
 * of the text: the doctor sees, edits and saves the same thing. Keep the box
 * read-only while generating is true. typed is the doctor's own text during
 * that time: a half-written suggestion is not worth keeping in Unfinished.
 */
export function useAiTextField({
  api,
  getText,
  setText,
  onFailed,
}: {
  api: string
  getText: () => string
  setText: (text: string) => void
  onFailed: () => void
}) {
  const { complete, completion, stop } = useCompletion({ api })
  const [typed, setTyped] = useState<string | null>(null)
  const current = useRef<{ typed: string; mode: SuggestionMode } | null>(null)

  useEffect(() => {
    if (!current.current || !completion) return
    setText(applySuggestion(current.current.typed, completion, current.current.mode))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completion])

  const generate = async (prompt: string, mode: SuggestionMode) => {
    if (current.current) return
    const request = { typed: getText(), mode }
    current.current = request
    setTyped(request.typed)
    let suggestion: string | null | undefined
    try {
      suggestion = await complete(prompt)
    } catch (err) {
      console.error("Suggestion failed:", err)
    }
    if (current.current !== request) return // cancelled
    current.current = null
    setText(applySuggestion(request.typed, suggestion, mode))
    setTyped(null)
    if (!suggestion?.trim()) onFailed()
  }

  /** Stops the suggestion and puts the doctor's own text back. */
  const cancel = () => {
    if (!current.current) return
    setText(current.current.typed)
    current.current = null
    stop()
    setTyped(null)
  }

  return { generate, generating: typed !== null, typed, cancel }
}
