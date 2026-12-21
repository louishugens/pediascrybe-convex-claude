"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"

type DashboardKey = Parameters<ReturnType<typeof useTranslations<"dashboard">>>[0]

/**
 * Translated text for the dashboard frame (card titles, footers, skeletons).
 *
 * /user exports `instant = true`: its shell must not wait for request data.
 * getTranslations() reads the locale cookie, so it would block the shell
 * outside <Suspense>. This client component reads the locale from the
 * provider instead. Inside a <Suspense> boundary, getTranslations() is fine.
 */
export function DashboardText({
  id,
  values,
}: {
  id: DashboardKey
  values?: Record<string, string | number>
}) {
  const t = useTranslations("dashboard")
  return <>{t(id, values)}</>
}

/** "Hello <name>": the name is a server-rendered node that streams in. */
export function DashboardGreeting({ name }: { name: ReactNode }) {
  const t = useTranslations("dashboard")
  return <>{t.rich("greeting", { name: () => <>{name}</> })}</>
}
