"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useConvex } from "convex/react"
import { useTranslations } from "next-intl"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { authClient } from "@/lib/auth-client"
import { purgeDraftDevice } from "@/lib/drafts/device-db"
import { countUnsyncedDrafts, pushAllDrafts } from "@/lib/drafts/store"

/** A dead connection must not keep the doctor signed in. */
const PUSH_WAIT_MS = 5_000

/**
 * The doctor's sign-out. Unfinished work goes to the server first, then the
 * device copy is deleted. When some of it cannot be sent, asks before it is
 * lost. Render {dialog} next to the menu.
 */
export function useSignOut() {
  const router = useRouter()
  const convex = useConvex()
  const t = useTranslations("drafts.signOut")
  const [unsent, setUnsent] = useState(0)

  const finish = async () => {
    try {
      await authClient.signOut()
    } finally {
      // Last: a form that closes with the session may still write its text
      await purgeDraftDevice()
    }
    router.push("/")
  }

  const signOut = async () => {
    await Promise.race([pushAllDrafts(convex), new Promise((resolve) => setTimeout(resolve, PUSH_WAIT_MS))])
    const left = await countUnsyncedDrafts()
    if (left > 0) setUnsent(left)
    else await finish()
  }

  const dialog = (
    <AlertDialog open={unsent > 0} onOpenChange={(open) => !open && setUnsent(0)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("body", { count: unsent })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => void finish()}>
            {t("confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return { signOut, dialog }
}
