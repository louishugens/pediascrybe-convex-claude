import { isSamePage, unsavedChanges } from "@/lib/unsaved-changes"

/**
 * Asks before Back or Forward leaves a form with unsaved changes.
 *
 * Call it from instrumentation-client.ts only. Listeners on window for popstate
 * run in the order they were added, and Next.js hides the page in its own one:
 * this must be added before Next.js starts.
 */
export function installHistoryGuard() {
  // History entry of the page on screen. Popstate fires after the browser
  // moved, so it must be known before.
  let page = { state: window.history.state, url: window.location.href }
  const rememberPage = () => {
    page = { state: window.history.state, url: window.location.href }
  }
  unsavedChanges.subscribe(rememberPage)
  window.addEventListener("pointerdown", rememberPage, true)
  window.addEventListener("keydown", rememberPage, true)

  window.addEventListener("popstate", (event) => {
    if (!unsavedChanges.hasUnsavedChanges() || isSamePage(window.location.href, page.url)) return
    event.stopImmediatePropagation()
    // The page on screen did not change. Put its address back on top of the
    // entry the browser moved to; "leave" then goes back to that entry.
    window.history.pushState(page.state, "", page.url)
    unsavedChanges.request(() => window.history.back())
  })
}
