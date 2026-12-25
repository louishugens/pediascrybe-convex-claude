"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import { FileText, RefreshCw, Stethoscope, UserRound, Users, Video, BriefcaseMedical } from "lucide-react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Spinner } from "@/components/ui/spinner"
import { useAdminReady } from "@/components/admin/admin-role-guard"
import { AdminPageHeader } from "@/components/admin/admin-table"
import { RoleBadge, actorLabel, useAuditLabels } from "@/components/admin/audit-entry"
import { AdminStatsSkeleton, AdminTableBodySkeleton } from "@/components/skeletons/admin-skeletons"
import { useLocaleFormat } from "@/hooks/use-locale-format"

type Stats = NonNullable<FunctionReturnType<typeof api.adminStats.getPlatformStats>["stats"]>

/** /admin: the figures of the last count, then the last audit entries. */
export function AdminDashboard() {
  const t = useTranslations("admin.dashboard")
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const data = useQuery(api.adminStats.getPlatformStats, ready ? {} : "skip")
  const refresh = useMutation(api.adminStats.refreshPlatformStats)
  const [starting, setStarting] = useState(false)
  const busy = starting || data?.running === true

  const onRefresh = async () => {
    setStarting(true)
    try {
      await refresh({})
    } catch {
      toast.error(t("refreshError"))
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <AdminPageHeader
          title={t("title")}
          subtitle={
            data?.running
              ? t("counting")
              : data?.countedAt
                ? t("countedAt", { date: formatDate(data.countedAt, "PPp") })
                : ""
          }
        />
        <Button variant="outline" onClick={onRefresh} disabled={!data || busy}>
          {busy ? <Spinner /> : <RefreshCw />}
          {t("refresh")}
        </Button>
      </div>

      {data === undefined ? (
        <AdminStatsSkeleton />
      ) : data.stats ? (
        <Figures stats={data.stats} />
      ) : (
        <div className="py-12 text-center text-muted-foreground">
          <p>{t("emptyTitle")}</p>
          <p className="text-xs mt-1">{t("emptyBody")}</p>
        </div>
      )}

      <RecentActivity />
    </div>
  )
}

function Figures({ stats }: { stats: Stats }) {
  const t = useTranslations("admin.dashboard")
  const { number, dateTime } = useLocaleFormat()

  const cards = [
    { key: "patients", icon: Users, value: stats.patients.total, count: stats.patients.portalEnabled },
    { key: "visits", icon: Stethoscope, value: stats.visits.total, count: stats.visits.last30Days },
    { key: "parents", icon: UserRound, value: stats.parents.total, count: stats.parents.links },
    { key: "files", icon: FileText, value: stats.files.total, count: stats.files.fromParents },
    { key: "videoVisits", icon: Video, value: stats.videoVisits.total, count: stats.videoVisits.cancelled },
    { key: "doctors", icon: BriefcaseMedical, value: stats.doctors.total, count: stats.doctors.admins },
  ] as const

  const trendConfig = {
    visits: { label: t("trend.visits"), color: "var(--primary)" },
    newPatients: {
      label: t("trend.newPatients"),
      color: "color-mix(in oklch, var(--primary) 45%, transparent)",
    },
  } satisfies ChartConfig

  const trend = stats.trend.map(({ month, ...counts }) => ({
    ...counts,
    month: dateTime(new Date(`${month}-15T12:00:00Z`), { month: "short" }),
  }))

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.key} className="glass card-hover">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{t(`cards.${card.key}`)}</CardTitle>
              <card.icon className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{number(card.value)}</div>
            </CardContent>
            <CardFooter>
              <p className="text-xs text-muted-foreground italic">
                {t(`cards.${card.key}Detail`, { count: card.count })}
              </p>
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card className="glass">
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("trend.title")}</CardTitle>
          <CardDescription>{t("trend.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={trendConfig} className="h-[300px] w-full">
            <BarChart data={trend}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} tickMargin={10} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="visits" fill="var(--color-visits)" radius={8} />
              <Bar dataKey="newPatients" fill="var(--color-newPatients)" radius={8} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}

const RECENT = { paginationOpts: { numItems: 8, cursor: null } }

function RecentActivity() {
  const t = useTranslations("admin.dashboard.activity")
  const tCommon = useTranslations("admin.common")
  const labels = useAuditLabels()
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const recent = useQuery(api.auditLogViewer.list, ready ? RECENT : "skip")

  return (
    <Card className="glass">
      <CardHeader>
        <CardTitle className="text-sm font-medium">{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {recent === undefined ? (
          <AdminTableBodySkeleton rows={4} columns={3} />
        ) : recent.page.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y rounded-md border bg-card/40">
            {recent.page.map((entry) => (
              <li key={entry._id} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{labels.action(entry.action)}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {actorLabel(entry) ?? tCommon("unknown")} · {formatDate(entry.timestamp, "PP p")}
                  </div>
                </div>
                <RoleBadge role={entry.actorRole} />
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/audit" className="block text-xs text-primary hover:underline pt-1">
          {t("seeAll")}
        </Link>
      </CardContent>
    </Card>
  )
}
