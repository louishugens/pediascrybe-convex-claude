"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { ChevronRight, FilePen } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useDraftList } from "@/lib/drafts/use-draft-list"

/**
 * Dashboard card: how many forms were left unfinished. Same card as
 * dashboard/stats/labAttentionStat.tsx. Renders nothing at zero.
 */
export function DraftsStat() {
  const t = useTranslations("drafts.stat")
  const drafts = useDraftList()

  if (!drafts || drafts.length === 0) return null

  return (
    <div className="mt-4">
      <Card className="glass card-hover">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">{t("title")}</CardTitle>
          <FilePen className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold">{drafts.length}</span>
            <span className="text-sm text-muted-foreground">
              {t("label", { count: drafts.length })}
            </span>
          </div>
          <Link
            href={"/user/drafts" as any}
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            {t("open")}
            <ChevronRight className="h-3 w-3" />
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
