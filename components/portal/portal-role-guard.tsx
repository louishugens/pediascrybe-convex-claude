"use client"

import { useConvexAuth, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { authClient } from "@/lib/auth-client"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Spinner } from "@/components/ui/spinner"

export function PortalRoleGuard({ children }: { children: React.ReactNode }) {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const { isLoading: convexAuthLoading, isAuthenticated: convexAuthenticated } = useConvexAuth()
  const appUser = useQuery(api.appUsers.getCurrentAppUser)
  const router = useRouter()
  const tCommon = useTranslations("common")

  // Wait for both session and appUser to be ready before redirecting
  const isLoading = sessionPending || appUser === undefined || (session && appUser === null)

  useEffect(() => {
    if (isLoading) return
    if (!session || !appUser || appUser.role !== "patient") {
      router.replace("/user")
    }
  }, [isLoading, session, appUser, router])

  // Convex auth settled and not authenticated: ClientAuthBoundary redirects a
  // signed-out visitor. Unmount the pages so their queries do not fire
  // unauthenticated meanwhile; same spinner as before.
  if (!convexAuthLoading && !convexAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner aria-label={tCommon("loading")} />
      </div>
    )
  }

  // Still resolving (the first render, and the prerendered App Shell): render
  // the pages as-is. Each page shows its own skeleton; portal data comes from
  // Convex queries that check the parent account on the server, so nothing is
  // shown before the session is confirmed. A full-screen spinner here would
  // keep every portal page out of the prerendered shell.
  if (sessionPending || appUser === undefined) {
    return <>{children}</>
  }

  // Session present but no app user yet: keep the previous behaviour.
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner aria-label={tCommon("loading")} />
      </div>
    )
  }

  if (!session || !appUser || appUser.role !== "patient") {
    return null
  }

  return <>{children}</>
}
