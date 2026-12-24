"use client"

import { useCallback } from "react"
import { toast } from "sonner"
import { useTranslations } from "next-intl"

type SaveResult = { ok: true; data: any } | { ok: false }

/**
 * POSTs a form to one of our API routes. ok is true only when the server
 * confirmed the save. In every other case the doctor already sees a message.
 */
export function useSaveRequest() {
  const t = useTranslations("common.saveStatus")

  return useCallback(
    async (url: string, body: unknown): Promise<SaveResult> => {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
        if (response.ok) return { ok: true, data: await response.json() }
        toast.error(response.status === 401 ? t("sessionExpired") : t("failed"))
      } catch (err) {
        console.error(`Save failed (${url}):`, err)
        toast.error(t("failed"))
      }
      return { ok: false }
    },
    [t]
  )
}
