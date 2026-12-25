"use client"

import { usePaginatedQuery } from "convex/react"
import { useTranslations } from "next-intl"
import { api } from "@/convex/_generated/api"
import { Badge } from "@/components/ui/badge"
import { useAdminReady } from "@/components/admin/admin-role-guard"
import { AdminPageHeader, AdminTable } from "@/components/admin/admin-table"
import { RoleBadge } from "@/components/admin/audit-entry"
import { useLocaleFormat } from "@/hooks/use-locale-format"

const PAGE_SIZE = 25
const FIRST_PAGE = { initialNumItems: PAGE_SIZE }

function NameAndEmail({ name, email }: { name: string | null; email: string | null }) {
  return (
    <div>
      <div className="font-medium">{name ?? email}</div>
      {name && email && <div className="text-xs text-muted-foreground">{email}</div>}
    </div>
  )
}

/** /admin/accounts */
export function AccountList() {
  const t = useTranslations("admin.accounts")
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const list = usePaginatedQuery(api.adminStats.listAccounts, ready ? {} : "skip", FIRST_PAGE)

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t("title")} subtitle={t("subtitle")} />
      <AdminTable
        {...list}
        pageSize={PAGE_SIZE}
        empty={t("empty")}
        columns={[
          { key: "account", header: t("account"), cell: (a) => <NameAndEmail name={a.name} email={a.email} /> },
          {
            key: "role",
            header: t("role"),
            cell: (a) => (
              <div className="flex flex-wrap items-center gap-2">
                <RoleBadge role={a.role} />
                {a.role !== "patient" && !a.hasDoctorProfile && (
                  <Badge variant="secondary">{t("noProfile")}</Badge>
                )}
              </div>
            ),
          },
          { key: "created", header: t("created"), className: "whitespace-nowrap", cell: (a) => formatDate(a.createdAt, "PP") },
          {
            key: "lastSignIn",
            header: t("lastSignIn"),
            className: "whitespace-nowrap text-muted-foreground",
            cell: (a) => (a.lastSignInAt ? formatDate(a.lastSignInAt, "PP p") : t("signedOut")),
          },
        ]}
      />
    </div>
  )
}

/** /admin/patients */
export function PatientDirectory() {
  const t = useTranslations("admin.patients")
  const tCommon = useTranslations("admin.common")
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const list = usePaginatedQuery(api.adminStats.listPatients, ready ? {} : "skip", FIRST_PAGE)

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t("title")} subtitle={t("subtitle")} />
      <AdminTable
        {...list}
        pageSize={PAGE_SIZE}
        empty={t("empty")}
        columns={[
          { key: "name", header: t("name"), className: "font-medium", cell: (p) => p.name },
          { key: "birthdate", header: t("birthdate"), className: "whitespace-nowrap", cell: (p) => formatDate(p.birthdate, "PP") },
          { key: "sex", header: t("sex"), cell: (p) => p.sex && t(p.sex) },
          { key: "doctor", header: t("doctor"), cell: (p) => p.doctorName ?? tCommon("unknown") },
          { key: "portal", header: t("portal"), cell: (p) => p.portalEnabled && <Badge>{t("portalOn")}</Badge> },
          { key: "added", header: t("added"), className: "whitespace-nowrap", cell: (p) => formatDate(p.createdAt, "PP") },
        ]}
      />
    </div>
  )
}

const PAYMENT_VARIANT = { paid: "default", pending: "secondary", offline: "outline" } as const

/** /admin/appointments */
export function VisitDirectory() {
  const t = useTranslations("admin.appointments")
  const tCommon = useTranslations("admin.common")
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const list = usePaginatedQuery(api.adminStats.listAppointments, ready ? {} : "skip", FIRST_PAGE)

  return (
    <div className="space-y-6">
      <AdminPageHeader title={t("title")} subtitle={t("subtitle")} />
      <AdminTable
        {...list}
        pageSize={PAGE_SIZE}
        empty={t("empty")}
        columns={[
          { key: "date", header: t("date"), className: "whitespace-nowrap", cell: (a) => formatDate(a.startDate, "PP p") },
          { key: "patient", header: t("patient"), className: "font-medium", cell: (a) => a.patientName ?? tCommon("unknown") },
          { key: "doctor", header: t("doctor"), cell: (a) => a.doctorName ?? tCommon("unknown") },
          {
            key: "payment",
            header: t("payment"),
            cell: (a) => a.status && <Badge variant={PAYMENT_VARIANT[a.status]}>{t(`status.${a.status}`)}</Badge>,
          },
        ]}
      />
    </div>
  )
}

const INVITATION_VARIANT = {
  accepted: "default",
  pending: "secondary",
  expired: "outline",
  revoked: "outline",
} as const

/** /admin/parents */
export function ParentDirectory() {
  const t = useTranslations("admin.parents")
  const tCommon = useTranslations("admin.common")
  const { formatDate } = useLocaleFormat()
  const ready = useAdminReady()
  const parents = usePaginatedQuery(api.adminStats.listParents, ready ? {} : "skip", FIRST_PAGE)
  const invitations = usePaginatedQuery(api.adminStats.listInvitations, ready ? {} : "skip", FIRST_PAGE)

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <AdminPageHeader title={t("title")} subtitle={t("subtitle")} />
        <AdminTable
          {...parents}
          pageSize={PAGE_SIZE}
          empty={t("empty")}
          columns={[
            {
              key: "parent",
              header: t("parent"),
              cell: (p) =>
                p.accountDeleted ? (
                  <span className="text-muted-foreground">{t("deleted")}</span>
                ) : (
                  <NameAndEmail name={p.name} email={p.email} />
                ),
            },
            { key: "child", header: t("child"), cell: (p) => p.childName ?? tCommon("unknown") },
            {
              key: "relationship",
              header: t("relationship"),
              cell: (p) => (
                <div className="flex items-center gap-2">
                  {t(`relationships.${p.relationship}`)}
                  {p.isPrimary && <Badge variant="secondary">{t("primary")}</Badge>}
                </div>
              ),
            },
            { key: "joined", header: t("joined"), className: "whitespace-nowrap", cell: (p) => formatDate(p.createdAt, "PP") },
          ]}
        />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t("invitations.title")}</h2>
        <AdminTable
          {...invitations}
          pageSize={PAGE_SIZE}
          empty={t("invitations.empty")}
          columns={[
            { key: "email", header: t("invitations.email"), className: "font-medium", cell: (i) => i.email },
            { key: "child", header: t("invitations.child"), cell: (i) => i.childName ?? tCommon("unknown") },
            {
              key: "state",
              header: t("invitations.state"),
              cell: (i) => (
                <Badge variant={INVITATION_VARIANT[i.status]}>{t(`invitations.status.${i.status}`)}</Badge>
              ),
            },
            { key: "sent", header: t("invitations.sent"), className: "whitespace-nowrap", cell: (i) => formatDate(i.createdAt, "PP") },
            { key: "expires", header: t("invitations.expires"), className: "whitespace-nowrap", cell: (i) => formatDate(i.expiresAt, "PP") },
          ]}
        />
      </div>
    </div>
  )
}
