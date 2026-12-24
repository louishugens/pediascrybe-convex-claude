"use client"

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { useFormState, type FieldValues, type UseFormReturn } from "react-hook-form"
import { toast } from "sonner"
import { useTranslations } from "next-intl"
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes"
import type { DraftController } from "@/lib/drafts/use-draft"

interface Saved<TInput> {
  /** Values the form keeps after the save (a new empty form, or what was saved). */
  resetTo: TInput
  /** Where to go after the save. */
  navigate?: () => void
}

interface SafeFormOptions<TInput extends FieldValues, TOutput> {
  form: UseFormReturn<TInput, any, any>
  /**
   * Saves the values. Returns false when nothing was saved, after it told the
   * doctor why: the form then stays open with everything he typed.
   */
  onSave: (values: TOutput) => Promise<Saved<TInput> | false>
  /** Message when a field is not valid. */
  invalidMessage?: string
  /** The data the form was opened with, for edit forms. */
  serverData?: unknown
  /** Form values for serverData, or the empty form. */
  initialValues: () => TInput
  /** Unsaved work outside the form values, such as a selected file. */
  otherChanges?: boolean
  /** Clears that work when the doctor leaves without saving. */
  onDiscard?: () => void
  /** Keeps the typed text in Unfinished (lib/drafts/use-draft.ts). */
  draft?: Pick<DraftController<any>, "autosaving" | "clear">
}

/**
 * Submit logic shared by the clinical forms, so a save cannot fail in silence:
 * - an invalid field gives a message, and the first one gets the focus;
 * - a failed save keeps the page and the typed values;
 * - one click gives one save, until the next page is shown;
 * - with unsaved changes, leaving the page asks first (UnsavedChangesGuard),
 *   except when the form keeps them in Unfinished (draft);
 * - a successful save, and nothing else, deletes the copy in Unfinished.
 *
 * The <form> needs noValidate (or the browser blocks the submit by itself) and
 * ref={formRef}; each input needs aria-invalid (FormControl sets it).
 */
export function useSafeForm<TInput extends FieldValues, TOutput>({
  form,
  onSave,
  invalidMessage,
  serverData,
  initialValues,
  otherChanges = false,
  onDiscard,
  draft,
}: SafeFormOptions<TInput, TOutput>) {
  const t = useTranslations("common.saveStatus")
  const formRef = useRef<HTMLFormElement>(null)
  const busy = useRef(false)
  const leaving = useRef(false)
  const [saving, setSaving] = useState(false)
  const [navigating, startNavigation] = useTransition()
  const { isDirty, submitCount, errors } = useFormState({ control: form.control })

  const release = useUnsavedChanges(isDirty || otherChanges, () => {
    onDiscard?.()
    form.reset(initialValues())
  }, !draft?.autosaving)

  // The errors are on screen when submitCount changes.
  useEffect(() => {
    if (submitCount === 0 || Object.keys(errors).length === 0) return
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (!field) return
    field.scrollIntoView({ behavior: "smooth", block: "center" })
    field.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitCount])

  useEffect(() => {
    if (saving || navigating || !leaving.current) return
    leaving.current = false
    busy.current = false
  }, [saving, navigating])

  // Next.js keeps recent pages alive and useForm reads its default values only
  // once. Show new server values when they arrive, but never over typed text.
  const shownData = useRef(serverData)
  useEffect(() => {
    if (shownData.current === serverData) return
    shownData.current = serverData
    if (!isDirty) form.reset(initialValues())
  }, [serverData, isDirty, form, initialValues])

  const run = async (values: TOutput) => {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    try {
      const saved = await onSave(values)
      if (saved) {
        release()
        void draft?.clear()
        form.reset(saved.resetTo)
        if (saved.navigate) {
          leaving.current = true
          startNavigation(saved.navigate)
        }
      }
    } catch (err) {
      console.error("Save failed:", err)
      toast.error(t("failed"))
    } finally {
      if (!leaving.current) busy.current = false
      setSaving(false)
    }
  }

  const onInvalid = () => {
    toast.error(invalidMessage ?? t("invalid"))
  }

  return {
    formRef,
    busy: saving || navigating,
    submit: (event?: FormEvent) => form.handleSubmit(run, onInvalid)(event),
  }
}
