"use client"

import { useState } from "react"
import { usePaginatedQuery, useQuery } from "convex/react"
import { useTranslations } from "next-intl"
import { Eye } from "lucide-react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAdminReady } from "@/components/admin/admin-role-guard"
import { AdminPageHeader, AdminTable } from "@/components/admin/admin-table"
import {
  AUDIT_ENTITY_TYPES,
  RoleBadge,
  actorLabel,
  useAuditLabels,
  type AuditEntry,
} from "@/components/admin/audit-entry"
import { useLocaleFormat } from "@/hooks/use-locale-format"

const ALL = "__all__"
const PAGE_SIZE = 50

/** /admin/audit: filters, the entries newest first, and one entry in full. */
export function AuditLog() {
  const t = useTranslations("admin.audit")
  const tCommon = useTranslations("admin.common")
  const labels = useAuditLabels()
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const [action, setAction] = useState(ALL)
  const [entityType, setEntityType] = useState(ALL)
  const [open, setOpen] = useState<AuditEntry | null>(null)
  const filtered = action !== ALL || entityType !== ALL

  const actionTypes = useQuery(api.auditLogViewer.actionTypes, ready ? {} : "skip")
  const { results, status, loadMore } = usePaginatedQuery(
    api.auditLogViewer.list,
    ready
      ? {
          action: action === ALL ? undefined : action,
          entityType: entityType === ALL ? undefined : entityType,
        }
      : "skip",
    { initialNumItems: PAGE_SIZE }
  )

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="flex flex-wrap items-center gap-3">
        <Select value={action} onValueChange={setAction}>
          <SelectTrigger className="w-full sm:w-64" aria-label={t("filters.action")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("filters.allActions")}</SelectItem>
            {(actionTypes ?? []).map((type) => (
              <SelectItem key={type} value={type}>
                {labels.action(type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={entityType} onValueChange={setEntityType}>
          <SelectTrigger className="w-full sm:w-64" aria-label={t("filters.entity")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("filters.allEntities")}</SelectItem>
            {AUDIT_ENTITY_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {labels.entity(type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setAction(ALL)
              setEntityType(ALL)
            }}
          >
            {t("filters.clear")}
          </Button>
        )}
      </div>

      <AdminTable
        results={results}
        status={status}
        loadMore={loadMore}
        pageSize={PAGE_SIZE}
        empty={filtered ? t("emptyFiltered") : t("empty")}
        columns={[
          {
            key: "date",
            header: t("columns.date"),
            className: "whitespace-nowrap text-muted-foreground",
            cell: (entry) => formatDate(entry.timestamp, "PP pp"),
          },
          {
            key: "actor",
            header: t("columns.actor"),
            cell: (entry) => (
              <div className="flex items-center gap-2">
                <span className="max-w-48 truncate font-medium">
                  {actorLabel(entry) ?? tCommon("unknown")}
                </span>
                <RoleBadge role={entry.actorRole} />
              </div>
            ),
          },
          {
            key: "action",
            header: t("columns.action"),
            className: "whitespace-nowrap",
            cell: (entry) => labels.action(entry.action),
          },
          {
            key: "entity",
            header: t("columns.entity"),
            className: "whitespace-nowrap",
            cell: (entry) => labels.entity(entry.entityType),
          },
          {
            key: "details",
            header: t("columns.details"),
            cell: (entry) => (
              <div className="flex items-center justify-between gap-2">
                <span className="block max-w-56 truncate font-mono text-xs text-muted-foreground">
                  {entry.details}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("view")}
                  onClick={() => setOpen(entry)}
                >
                  <Eye />
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent>{open && <EntryDetail entry={open} />}</DialogContent>
      </Dialog>
    </div>
  )
}

function EntryDetail({ entry }: { entry: AuditEntry }) {
  const t = useTranslations("admin.audit")
  const tCommon = useTranslations("admin.common")
  const labels = useAuditLabels()
  const { formatDate } = useLocaleFormat()

  const rows: [string, React.ReactNode][] = [
    [t("columns.actor"), actorLabel(entry) ?? tCommon("unknown")],
    ...(entry.actorName && entry.actorEmail ? [["", entry.actorEmail] as [string, string]] : []),
    [t("detail.actorId"), <code key="actor">{entry.actorAuthUserId}</code>],
    [t("detail.code"), <code key="code">{entry.action}</code>],
    [t("columns.entity"), labels.entity(entry.entityType)],
    [t("detail.entityId"), <code key="entity">{entry.entityId}</code>],
  ]

  return (
    <>
      <DialogHeader>
        <DialogTitle>{labels.action(entry.action)}</DialogTitle>
        <DialogDescription>{formatDate(entry.timestamp, "PPP pp")}</DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value], i) => (
          <div key={i} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">{t("detail.details")}</p>
        {entry.details ? (
          <pre className="max-h-60 overflow-auto rounded-md border bg-muted/40 p-3 text-xs">
            {prettyDetails(entry.details)}
          </pre>
        ) : (
          <p>{t("detail.noDetails")}</p>
        )}
      </div>
    </>
  )
}

function prettyDetails(details: string): string {
  try {
    return JSON.stringify(JSON.parse(details), null, 2)
  } catch {
    return details
  }
}
