"use client"

import { useRef, useState } from "react"

/** The report body without the code fence and the body tags the model adds. */
function toHtml(text: string) {
  const clean = text
    .replace(/^```html\n?/i, "")
    .replace(/```$/g, "")
    .replace(/<\/?body>/g, "")
    .trim()
  return clean.startsWith("<") ? clean : `<p>${clean}</p>`
}

/**
 * Streams an AI report into the content field. Like use-ai-text-field.ts:
 * typed is the doctor's own text while the suggestion comes in, and a
 * suggestion that fails or is cancelled puts it back.
 */
export function useAiReportText({
  getText,
  setText,
  onFailed,
}: {
  getText: () => string
  setText: (html: string) => void
  onFailed: () => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  const current = useRef<{ typed: string; abort: AbortController } | null>(null)

  const generate = async (messages: unknown[]) => {
    if (current.current) return
    const request = { typed: getText(), abort: new AbortController() }
    current.current = request
    setTyped(request.typed)
    let failed = false
    try {
      const response = await fetch("/api/ai/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
        signal: request.abort.signal,
      })
      if (!response.ok || !response.body) throw new Error("Failed to generate report")

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let text = ""
      while (true) {
        const { done, value } = await reader.read()
        if (current.current !== request) return // cancelled
        if (done) break
        text += decoder.decode(value, { stream: true })
        setText(toHtml(text))
      }
      failed = !text.trim()
    } catch (error) {
      if (current.current !== request) return // cancelled
      console.error("Error generating report:", error)
      failed = true
    }
    current.current = null
    setTyped(null)
    if (failed) {
      setText(request.typed)
      onFailed()
    }
  }

  /** Stops the suggestion and puts the doctor's own text back. */
  const cancel = () => {
    const request = current.current
    if (!request) return
    current.current = null
    request.abort.abort()
    setText(request.typed)
    setTyped(null)
  }

  return { generate, generating: typed !== null, typed, cancel }
}
