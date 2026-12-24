export type SuggestionMode = "replace" | "append"

/**
 * Text of the box while a suggestion arrives and after it ends.
 * An empty or failed suggestion gives the doctor's own text back.
 */
export function applySuggestion(
  typed: string,
  suggestion: string | null | undefined,
  mode: SuggestionMode
): string {
  if (!suggestion?.trim()) return typed
  if (mode === "replace" || !typed.trim()) return suggestion
  return `${typed.trimEnd()}\n\n${suggestion}`
}
