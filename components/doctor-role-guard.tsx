"use client"

import { useConvexAuth, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { authClient } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Spinner } from "@/components/ui/spinner"
import { useNetworkStatus } from "@/lib/offline/hooks/useNetworkStatus"
import { getCachedAppUser } from "@/lib/offline/cache-manager"
import { WifiOff } from "lucide-react"
import { useTranslations } from "next-intl"

export function DoctorRoleGuard({ children }: { children: React.ReactNode }) {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const { isLoading: convexAuthLoading, isAuthenticated: convexAuthenticated } = useConvexAuth()
  const { isOnline } = useNetworkStatus()
  const appUser = useQuery(api.appUsers.getCurrentAppUser, isOnline ? undefined : "skip")
  const router = useRouter()
  const t = useTranslations("shell.errors")
  const [offlineAuth, setOfflineAuth] = useState<"loading" | "allowed" | "denied">("loading")

  // Offline auth check
  useEffect(() => {
    if (isOnline) {
      setOfflineAuth("loading")
      return
    }

    // When offline and Convex returns undefined, check IndexedDB
    if (appUser === undefined && session?.user?.id) {
      getCachedAppUser(session.user.id).then((cached) => {
        if (cached && (cached.role === "doctor" || cached.role === "admin")) {
          setOfflineAuth("allowed")
        } else if (cached && cached.role === "patient") {
          router.replace("/portal")
        } else {
          setOfflineAuth("denied")
        }
      }).catch(() => {
        setOfflineAuth("denied")
      })
    } else if (!session && !sessionPending) {
      setOfflineAuth("denied")
    }
  }, [isOnline, appUser, session, sessionPending, router])

  // Offline: no cached user
  if (!isOnline && offlineAuth === "denied") {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-muted-foreground">
        <WifiOff className="h-12 w-12" />
        <p className="text-lg font-medium">{t("offlineTitle")}</p>
        <p className="text-sm">{t("offlineSignIn")}</p>
      </div>
    )
  }

  // Offline: cached doctor — allow access
  if (!isOnline && offlineAuth === "allowed") {
    return <>{children}</>
  }

  // Online: standard flow
  // Convex auth settled and not authenticated (signed out, or the token is
  // still being swapped right after sign-in): ClientAuthBoundary redirects a
  // signed-out visitor to "/". Unmount the pages so their queries do not fire
  // unauthenticated in the meantime; show the same spinner as before.
  if (isOnline && !convexAuthLoading && !convexAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner />
      </div>
    )
  }

  // Still resolving (the first render, and the prerendered App Shell): render
  // the pages as-is. Each page shows its own skeleton, and its data comes from
  // Convex / fetchAuthQuery, which enforce auth on the server, so nothing of
  // the account is shown before the session is confirmed. A full-screen
  // spinner here would keep every page out of the prerendered shell.
  if (isOnline && (sessionPending || appUser === undefined)) {
    return <>{children}</>
  }

  // Session present but no app user yet: keep the previous behaviour.
  if (isOnline && session && appUser === null) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner />
      </div>
    )
  }

  if (appUser?.role === "patient") {
    return null
  }

  return <>{children}</>
}
