"use client"

import { useState } from "react"
import Link from "next/link"
import { useConvex } from "convex/react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { FilePen } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { draftResumeHref } from "@/lib/drafts/core"
import { discardDraft } from "@/lib/drafts/store"
import { useDraftList } from "@/lib/drafts/use-draft-list"
import { DiscardDraftDialog, useDraftErrorMessage, useDraftFormLabel, useDraftStamp } from "./draft-controls"

/**
 * Patient page: "Unfinished prescription from Tue 14:32 · Resume · Discard".
 * The newest draft for this patient; the rest are one link away on
 * /user/drafts. Wears the amber of components/subscription-banner.tsx.
 */
export function PatientDraftsBanner({ patientId }: { patientId: string }) {
  const t = useTranslations("drafts.banner")
  const tDiscard = useTranslations("drafts.discard")
  const formLabel = useDraftFormLabel()
  const stamp = useDraftStamp()
  const convex = useConvex()
  const drafts = useDraftList(patientId)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const errorMessage = useDraftErrorMessage()

  if (!drafts || drafts.length === 0) return null
  const latest = drafts[0]
  const parts = { patientId, formType: latest.formType, targetId: latest.targetId }

  const onDiscard = async () => {
    try {
      await discardDraft(convex, parts)
      toast.success(tDiscard("done"))
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <>
      <Alert className="relative border-amber-500/50 bg-amber-500/10">
        <FilePen className="h-4 w-4 text-amber-500" />
        <AlertTitle>
          {t("title", { form: formLabel(latest.formType), date: stamp(latest.updatedAt) })}
        </AlertTitle>
        <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>
            {drafts.length > 1 && (
              <Link href={"/user/drafts" as any} className="text-primary hover:underline">
                {t("more", { count: drafts.length - 1 })}
              </Link>
            )}
          </span>
          <span className="flex shrink-0 gap-2">
            <Button size="sm" variant="outline" className="rounded-full" onClick={() => setConfirmOpen(true)}>
              {t("discard")}
            </Button>
            <Button size="sm" className="rounded-full" asChild>
              <Link href={draftResumeHref(parts) as any}>{t("resume")}</Link>
            </Button>
          </span>
        </AlertDescription>
      </Alert>
      <DiscardDraftDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        formType={latest.formType}
        patientName={latest.patientName}
        onConfirm={onDiscard}
      />
    </>
  )
}
