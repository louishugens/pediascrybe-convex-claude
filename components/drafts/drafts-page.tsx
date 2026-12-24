"use client"

import { useState } from "react"
import Link from "next/link"
import { useConvex } from "convex/react"
import { useTranslations } from "next-intl"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"
import { Check, FilePen } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DraftRowsSkeleton } from "@/components/skeletons/drafts-skeleton"
import { useLocaleFormat } from "@/hooks/use-locale-format"
import { DATE_FNS_LOCALES } from "@/lib/i18n/format"
import { DRAFT_TTL_MS, draftResumeHref, isExpiringSoon } from "@/lib/drafts/core"
import { discardDraft } from "@/lib/drafts/store"
import { useDraftList, type DraftListItem } from "@/lib/drafts/use-draft-list"
import { DiscardDraftDialog, useDraftErrorMessage, useDraftFormLabel } from "./draft-controls"

/**
 * /user/drafts: every form the doctor started and did not save. Visual model:
 * the parents' notifications (portal/notification-list.tsx), with the same
 * header, row surface and empty state.
 */
export function DraftsPage() {
  const t = useTranslations("drafts.page")
  const drafts = useDraftList()

  const header = (
    <div>
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <FilePen className="h-6 w-6 shrink-0" />
        {t("title")}
      </h1>
      <p className="text-muted-foreground mt-1">{t("subtitle")}</p>
      <p className="text-xs text-muted-foreground mt-1">{t("privacy")}</p>
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {header}
      {drafts === undefined ? (
        <DraftRowsSkeleton />
      ) : drafts.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Check className="h-10 w-10 mx-auto mb-3 opacity-50" />
          <p>{t("emptyTitle")}</p>
          <p className="text-xs mt-1">{t("emptyBody")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {drafts.map((draft) => (
            <DraftRow key={draft.key} draft={draft} />
          ))}
        </div>
      )}
    </div>
  )
}

function DraftRow({ draft }: { draft: DraftListItem }) {
  const t = useTranslations("drafts.page")
  const tDiscard = useTranslations("drafts.discard")
  const formLabel = useDraftFormLabel()
  const { formatDate, locale } = useLocaleFormat()
  const convex = useConvex()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const errorMessage = useDraftErrorMessage()

  const expiring = isExpiringSoon(draft.updatedAt)
  const patientName =
    draft.formType === "patient_new"
      ? draft.patientName || t("newPatient")
      : draft.patientName || t("unknownPatient")

  const onDiscard = async () => {
    try {
      await discardDraft(convex, {
        patientId: draft.patientId,
        formType: draft.formType,
        targetId: draft.targetId,
      })
      toast.success(tDiscard("done"))
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="font-semibold text-foreground truncate">{patientName}</p>
        <p className="text-sm text-muted-foreground">{formLabel(draft.formType)}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("lastEdit", {
              time: formatDistanceToNow(new Date(draft.updatedAt), { addSuffix: true, locale: DATE_FNS_LOCALES[locale] }),
            })}
          </span>
          {expiring && (
            <Badge variant="outline" className="border-amber-500/50 bg-amber-500/10 text-xs">
              {t("expires", {
                date: formatDate(draft.updatedAt + DRAFT_TTL_MS, "PPP"),
              })}
            </Badge>
          )}
          {draft.deviceOnly && (
            <Badge variant="outline" className="text-xs">
              {t("deviceOnly")}
            </Badge>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => setConfirmOpen(true)}>
          {t("discard")}
        </Button>
        <Button size="sm" className="rounded-full" asChild>
          <Link
            href={
              draftResumeHref({
                patientId: draft.patientId,
                formType: draft.formType,
                targetId: draft.targetId,
              }) as any
            }
          >
            {t("resume")}
          </Link>
        </Button>
      </div>
      <DiscardDraftDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        formType={draft.formType}
        patientName={draft.patientName}
        onConfirm={onDiscard}
      />
    </div>
  )
}
