"use client"

import { useEffect } from "react"
import { useConvex, useConvexAuth } from "convex/react"
import { authClient } from "@/lib/auth-client"
import { claimDraftDevice, pushAllDrafts } from "@/lib/drafts/store"

const RETRY_MS = 60_000

/**
 * Opens this device's unfinished work for the signed-in account, and wipes
 * what another account left here. Renders nothing.
 */
export function DraftDeviceClaim() {
  const { data: session } = authClient.useSession()
  const userId = session?.user?.id

  useEffect(() => {
    if (userId) void claimDraftDevice(userId)
  }, [userId])

  return null
}

/**
 * Pushes unfinished work written on this device while offline (or whose push
 * failed) to the server: on mount, on reconnect, and every minute. Mounted
 * once in app/user/layout.tsx.
 */
export function DraftsSync() {
  const convex = useConvex()
  const { isAuthenticated } = useConvexAuth()

  useEffect(() => {
    if (!isAuthenticated) return
    const run = () => void pushAllDrafts(convex)
    run()
    window.addEventListener("online", run)
    const id = setInterval(run, RETRY_MS)
    return () => {
      window.removeEventListener("online", run)
      clearInterval(id)
    }
  }, [isAuthenticated, convex])

  return <DraftDeviceClaim />
}
