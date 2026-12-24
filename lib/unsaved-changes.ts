// Keeps track of the forms that hold unsaved changes and of the navigation
// that waits for the doctor's answer. No React here, so it can be tested alone.
// components/unsaved-changes-guard.tsx listens to the browser and shows the
// question; hooks/use-unsaved-changes.ts connects a form.

type Action = () => void

export function createUnsavedChangesStore() {
  const forms = new Map<string, Action>()
  const listeners = new Set<Action>()
  let waiting: Action | null = null

  const emit = () => listeners.forEach((listener) => listener())

  const release = (id: string) => {
    if (forms.delete(id)) emit()
  }

  return {
    /** A form has unsaved changes. onDiscard puts its saved values back. */
    register(id: string, onDiscard: Action) {
      forms.set(id, onDiscard)
      emit()
      return () => {
        if (forms.get(id) === onDiscard) release(id)
      }
    },
    /** The form was saved. */
    release,
    hasUnsavedChanges: () => forms.size > 0,
    isAsking: () => waiting !== null,
    /** Runs the navigation now, or holds it and asks when a form is unsaved. */
    request(navigate: Action) {
      if (forms.size === 0) {
        navigate()
        return
      }
      waiting = navigate
      emit()
    },
    stay() {
      if (!waiting) return
      waiting = null
      emit()
    },
    leave() {
      const navigate = waiting
      const discards = [...forms.values()]
      waiting = null
      forms.clear()
      emit()
      discards.forEach((discard) => discard())
      navigate?.()
    },
    subscribe(listener: Action) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const unsavedChanges = createUnsavedChangesStore()

/** Use around router.push / router.back calls that are not a form's own save. */
export const confirmNavigation = unsavedChanges.request

interface LinkClick {
  href: string
  target?: string
  download?: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

/** True when the click makes this tab leave the page inside the app. */
export function leavesPage(click: LinkClick, currentUrl: string): boolean {
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false
  if (click.download || (click.target && click.target !== "_self")) return false
  let from: URL
  let to: URL
  try {
    from = new URL(currentUrl)
    to = new URL(click.href, currentUrl)
  } catch {
    return false
  }
  // Another site: the browser's own question (beforeunload) covers it.
  if (to.origin !== from.origin) return false
  return !isSamePage(to.href, from.href)
}

/** Same page when only the #hash differs. */
export function isSamePage(a: string, b: string): boolean {
  const [x, y] = [new URL(a), new URL(b)]
  return x.origin === y.origin && x.pathname === y.pathname && x.search === y.search
}
