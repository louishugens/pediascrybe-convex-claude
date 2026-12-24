"use client"

import { useEffect, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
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
import { leavesPage, unsavedChanges } from "@/lib/unsaved-changes"

/**
 * Mounted once in app/user/layout.tsx. Asks before the doctor leaves a form
 * that registered with useUnsavedChanges.
 *
 * Next.js has only <Link onNavigate> to block a navigation, one link at a
 * time, and nothing for the Back button. So this listens on window, before
 * Next.js: link clicks (all <a>, also the plain ones) and beforeunload (reload,
 * tab close, other site). Back and Forward: lib/unsaved-changes-history.ts.
 * router.push calls cannot be seen from here: wrap them in confirmNavigation.
 */
export function UnsavedChangesGuard() {
  const t = useTranslations("common.unsaved")
  const router = useRouter()
  const asking = useSyncExternalStore(unsavedChanges.subscribe, unsavedChanges.isAsking, () => false)

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !unsavedChanges.hasUnsavedChanges()) return
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]")
      if (!link) return
      const leaving = leavesPage(
        {
          href: link.href,
          target: link.target,
          download: link.hasAttribute("download"),
          button: event.button,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
        },
        window.location.href
      )
      if (!leaving) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const { pathname, search, hash } = new URL(link.href)
      unsavedChanges.request(() => {
        // Click again so the link keeps its own behaviour (offline routing,
        // closing the mobile menu).
        if (link.isConnected) link.click()
        else router.push((pathname + search + hash) as any)
      })
    }

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsavedChanges.hasUnsavedChanges()) return
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("click", onClick, true)
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => {
      window.removeEventListener("click", onClick, true)
      window.removeEventListener("beforeunload", onBeforeUnload)
    }
  }, [router])

  return (
    <AlertDialog open={asking} onOpenChange={(open) => !open && unsavedChanges.stay()}>
      {/* No focus return: the patient sidebar's ScrybeGPT box navigates when
          it gets the focus, and would ask again. */}
      <AlertDialogContent onCloseAutoFocus={(event) => event.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("body")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction variant="outline" onClick={() => unsavedChanges.leave()}>
            {t("leave")}
          </AlertDialogAction>
          <AlertDialogCancel variant="default">{t("stay")}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
