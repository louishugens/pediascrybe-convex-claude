// Keeps track of the forms that hold unsaved changes and of the navigation
// that waits for the doctor's answer. No React here, so it can be tested alone.
// components/unsaved-changes-guard.tsx listens to the browser and shows the
// question; hooks/use-unsaved-changes.ts connects a form.

type Action = () => void

export function createUnsavedChangesStore() {
  const forms = new Map<string, { onDiscard: Action; asks: () => boolean }>()
  const listeners = new Set<Action>()
  let waiting: Action | null = null

  const emit = () => listeners.forEach((listener) => listener())

  const mustAsk = () => [...forms.values()].some((form) => form.asks())

  const release = (id: string) => {
    if (forms.delete(id)) emit()
  }

  return {
    /**
     * A form has unsaved changes. onDiscard puts its saved values back. asks()
     * is false while the form keeps its text in Unfinished: leaving loses
     * nothing then.
     */
    register(id: string, onDiscard: Action, asks: () => boolean = () => true) {
      const form = { onDiscard, asks }
      forms.set(id, form)
      emit()
      return () => {
        if (forms.get(id) === form) release(id)
      }
    },
    /** The form was saved. */
    release,
    /** A form on screen holds typed text, kept in Unfinished or not. */
    hasOpenWork: () => forms.size > 0,
    /** Leaving now would lose typed text. */
    hasUnsavedChanges: mustAsk,
    isAsking: () => waiting !== null,
    /** Runs the navigation now, or holds it and asks when a form is unsaved. */
    request(navigate: Action) {
      if (!mustAsk()) {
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
      const discards = [...forms].filter(([, form]) => form.asks())
      waiting = null
      discards.forEach(([id]) => forms.delete(id))
      emit()
      discards.forEach(([, form]) => form.onDiscard())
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
