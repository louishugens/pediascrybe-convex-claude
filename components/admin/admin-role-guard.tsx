"use client"

import { createContext, useContext, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useConvexAuth, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { authClient } from "@/lib/auth-client"

const AdminReadyContext = createContext(false)

/**
 * True once the signed-in account is confirmed as an admin. Every admin query
 * passes "skip" until then, so nothing is asked on behalf of anyone else.
 */
export function useAdminReady() {
  return useContext(AdminReadyContext)
}

/**
 * Keeps doctors and parents out of /admin. This is the visible half only:
 * every admin function in Convex checks the role again on the server.
 */
export function AdminRoleGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const { isAuthenticated: convexAuthenticated } = useConvexAuth()
  const appUser = useQuery(api.appUsers.getCurrentAppUser)

  // Right after a navigation the Convex token can still be on its way: a null
  // app user with a live session means "loading", not "signed out".
  const isLoading = sessionPending || appUser === undefined || (session && appUser === null)
  const isAdmin = appUser?.role === "admin"

  useEffect(() => {
    if (isLoading || isAdmin) return
    if (!session) router.replace("/")
    else if (appUser?.role === "patient") router.replace("/portal")
    else router.replace("/user")
  }, [isLoading, isAdmin, session, appUser, router])

  // Settled and not an admin: the effect above is redirecting.
  if (!isLoading && !isAdmin) return null

  // Still resolving: show the frame and each page's own skeleton. No data is
  // asked for until `ready`.
  return (
    <AdminReadyContext.Provider value={isAdmin && convexAuthenticated}>
      {children}
    </AdminReadyContext.Provider>
  )
}
