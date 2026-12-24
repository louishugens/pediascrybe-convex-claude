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
import { isSamePage, leavesPage, unsavedChanges } from "@/lib/unsaved-changes"

/**
 * Mounted once in app/user/layout.tsx. Asks before the doctor leaves a form
 * that registered with useUnsavedChanges.
 *
 * Next.js has only <Link onNavigate> to block a navigation, one link at a
 * time, and nothing for the Back button. So this listens on window, before
 * Next.js: link clicks (all <a>, also the plain ones), popstate (Back and
 * Forward) and beforeunload (reload, tab close, other site). router.push calls
 * cannot be seen from here: wrap them in confirmNavigation.
 */
export function UnsavedChangesGuard() {
  const t = useTranslations("common.unsaved")
  const router = useRouter()
  const asking = useSyncExternalStore(unsavedChanges.subscribe, unsavedChanges.isAsking, () => false)

  useEffect(() => {
    // History entry of the page with the form. Popstate fires after the
    // browser moved, so it must be known before.
    let page = { state: window.history.state, url: window.location.href }
    const rememberPage = () => {
      page = { state: window.history.state, url: window.location.href }
    }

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

    const onPopState = (event: PopStateEvent) => {
      if (!unsavedChanges.hasUnsavedChanges() || isSamePage(window.location.href, page.url)) return
      event.stopImmediatePropagation()
      // The page on screen did not change. Put its address back on top of the
      // entry the browser moved to; "leave" then goes back to that entry.
      window.history.pushState(page.state, "", page.url)
      unsavedChanges.request(() => window.history.back())
    }

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsavedChanges.hasUnsavedChanges()) return
      event.preventDefault()
      event.returnValue = ""
    }

    const unsubscribe = unsavedChanges.subscribe(rememberPage)
    window.addEventListener("pointerdown", rememberPage, true)
    window.addEventListener("keydown", rememberPage, true)
    window.addEventListener("click", onClick, true)
    window.addEventListener("popstate", onPopState, true)
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => {
      unsubscribe()
      window.removeEventListener("pointerdown", rememberPage, true)
      window.removeEventListener("keydown", rememberPage, true)
      window.removeEventListener("click", onClick, true)
      window.removeEventListener("popstate", onPopState, true)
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
