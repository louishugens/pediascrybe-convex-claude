"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { FilePen, Save } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import type { DraftConflict, DraftFormType } from "@/lib/drafts/core"
import type { DraftController } from "@/lib/drafts/use-draft"

/** Localized name of a form type ("Prescription", "New consultation"...). */
export function useDraftFormLabel() {
  const t = useTranslations("drafts.formTypes")
  return (formType: DraftFormType) => t(formType)
}

/** "Tue 14:32": the short stamp used across the Unfinished surfaces. */
export function useDraftStamp() {
  const { formatDate } = useLocaleFormat()
  return (ms: number) => formatDate(ms, "EEE HH:mm")
}

/** The localized message for a drafts ConvexError (drafts.errors.*). */
export function useDraftErrorMessage() {
  const t = useTranslations("drafts.errors")
  return (error: unknown) => {
    // A ConvexError carries its code in data: the message is redacted in production
    const code = (error as { data?: { code?: unknown } } | null)?.data?.code
    return typeof code === "string" && t.has(code as never) ? t(code as never) : t("generic")
  }
}

/** Visit form fields whose label is not the field name (appointments.form.*). */
const VISIT_FIELDS: Record<string, string> = { serviceId: "recordType", cost: "servicePrice" }

/** A field name as the doctor knows it from the form. */
function useFieldLabel(formType: DraftFormType) {
  const tVisit = useTranslations("appointments.form")
  const tFields = useTranslations("drafts.fields")
  return (field: string) => {
    if (formType === "consultation_edit") return tVisit((VISIT_FIELDS[field] ?? field) as never)
    return tFields.has(field as never) ? tFields(field as never) : tFields("other")
  }
}

/**
 * "Saved in Unfinished at 14:32" under the save button: a muted line, like the
 * portal visibility hints of the visit form.
 */
export function DraftSavedIndicator({ draft }: { draft: DraftController<any> }) {
  const t = useTranslations("drafts.indicator")
  const { formatDate } = useLocaleFormat()
  if (draft.savedAt === null) return null
  const time = formatDate(draft.savedAt, "HH:mm")
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" aria-live="polite">
      <Save className="h-3 w-3" />
      {draft.savedWhere === "device" ? t("savedDevice", { time }) : t("saved", { time })}
    </span>
  )
}

/** Confirm before unfinished work is thrown away (discard always asks). */
export function DiscardDraftDialog({
  open,
  onOpenChange,
  formType,
  patientName,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  formType: DraftFormType
  patientName?: string | null
  onConfirm: () => void | Promise<void>
}) {
  const t = useTranslations("drafts.discard")
  const formLabel = useDraftFormLabel()
  const form = formLabel(formType)
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {patientName ? t("body", { form, patientName }) : t("bodyNoPatient", { form })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => void onConfirm()}>
            {t("confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** One field of the comparison as text. */
function formatValue(value: unknown, empty: string, formatDay: (iso: string) => string): string {
  if (value === null || value === undefined || value === "") return empty
  if (value instanceof Date) return formatDay(value.toISOString())
  // Rows of a prescription, a lab order or a receipt: one row after the other
  if (Array.isArray(value)) {
    const rows = value.map((row) => formatValue(row, "", formatDay)).filter(Boolean)
    return rows.join(" / ") || empty
  }
  if (typeof value === "object") {
    return Object.values(value).map((part) => formatValue(part, "", formatDay)).filter(Boolean).join(" ")
  }
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value)) return formatDay(value)
    // Documents are stored as HTML: compare the words
    const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
    return text.length > 300 ? `${text.slice(0, 300)}…` : text || empty
  }
  return String(value)
}

/** The text of a stored code (a service id, a document type); undefined for the rest. */
type DescribeValue = (field: string, value: unknown) => string | undefined

/**
 * The record changed on the server after the unfinished copy started: show
 * each changed field (saved version now vs the unfinished one) before
 * applying. Visual model: components/offline/SyncConflictDialog.tsx.
 */
function DraftConflictDialog({
  formType,
  conflicts,
  describeValue,
  open,
  onOpenChange,
  onApply,
  onKeepSaved,
}: {
  formType: DraftFormType
  conflicts: DraftConflict[]
  describeValue?: DescribeValue
  open: boolean
  onOpenChange: (open: boolean) => void
  onApply: () => void
  onKeepSaved: () => void
}) {
  const t = useTranslations("drafts.conflict")
  const fieldLabel = useFieldLabel(formType)
  const { formatDate } = useLocaleFormat()
  const text = (field: string, value: unknown) =>
    describeValue?.(field, value) ?? formatValue(value, t("empty"), (iso) => formatDate(iso, "PPP"))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 my-4">
          {conflicts.map(({ field, server, draft }) => (
            <div key={field} className="rounded-lg border p-3 space-y-2">
              <span className="text-sm font-medium">{fieldLabel(field)}</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-md border p-2 text-xs">
                  <p className="font-medium text-muted-foreground mb-1">{t("savedVersion")}</p>
                  <p className="break-words">{text(field, server)}</p>
                </div>
                <div className="rounded-md border border-primary bg-primary/5 p-2 text-xs">
                  <p className="font-medium text-muted-foreground mb-1">{t("yourDraft")}</p>
                  <p className="break-words">{text(field, draft)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-full" onClick={onKeepSaved}>
            {t("keepSaved")}
          </Button>
          <Button className="rounded-full" onClick={onApply}>{t("apply")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Shown at the top of a form that has unfinished work:
 * "Unfinished from Tue 14:32 · Restore · Start fresh".
 * Wears the amber of components/subscription-banner.tsx.
 */
export function DraftRestoreBanner({
  draft,
  formType,
  patientName,
  describeValue,
}: {
  draft: DraftController<any>
  formType: DraftFormType
  patientName?: string | null
  describeValue?: DescribeValue
}) {
  const t = useTranslations("drafts.restore")
  const stamp = useDraftStamp()
  const [conflictOpen, setConflictOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const candidate = draft.candidate
  // The Restore button's handler: with conflicts the doctor chooses in the dialog
  const onRestore = () => {
    if (!candidate) return
    if (candidate.conflicts.length > 0) setConflictOpen(true)
    else draft.acceptCandidate()
  }
  if (!candidate) return null

  return (
    <>
      <Alert className="relative border-amber-500/50 bg-amber-500/10 mb-4">
        <FilePen className="h-4 w-4 text-amber-500" />
        <AlertTitle>{t("title", { date: stamp(candidate.updatedAt) })}</AlertTitle>
        <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>{t("body")}</span>
          <span className="flex shrink-0 gap-2">
            <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => setDiscardOpen(true)}>
              {t("startFresh")}
            </Button>
            <Button type="button" size="sm" className="rounded-full" onClick={onRestore}>
              {t("restore")}
            </Button>
          </span>
        </AlertDescription>
      </Alert>
      <DraftConflictDialog
        formType={formType}
        describeValue={describeValue}
        conflicts={candidate.conflicts}
        open={conflictOpen}
        onOpenChange={setConflictOpen}
        onApply={() => {
          setConflictOpen(false)
          draft.acceptCandidate()
        }}
        onKeepSaved={() => {
          // Keeping the saved version throws the unfinished copy away: confirm first
          setConflictOpen(false)
          setDiscardOpen(true)
        }}
      />
      <DiscardDraftDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        formType={formType}
        patientName={patientName}
        onConfirm={() => draft.discardCandidate()}
      />
    </>
  )
}
