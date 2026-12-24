"use client"

import { useEffect, useRef, useState } from "react"
import { useCompletion } from "@ai-sdk/react"
import { applySuggestion, type SuggestionMode } from "@/lib/ai-text"

/**
 * Streams an AI suggestion into a form field. The form value is the only copy
 * of the text: the doctor sees, edits and saves the same thing. Keep the box
 * read-only while generating is true.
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
  const [generating, setGenerating] = useState(false)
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
    setGenerating(true)
    let suggestion: string | null | undefined
    try {
      suggestion = await complete(prompt)
    } catch (err) {
      console.error("Suggestion failed:", err)
    }
    if (current.current !== request) return // cancelled
    current.current = null
    setText(applySuggestion(request.typed, suggestion, mode))
    setGenerating(false)
    if (!suggestion?.trim()) onFailed()
  }

  const cancel = () => {
    if (!current.current) return
    current.current = null
    stop()
    setGenerating(false)
  }

  return { generate, generating, cancel }
}
