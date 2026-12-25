"use client"

import type { FunctionReturnType } from "convex/server"
import { useTranslations } from "next-intl"
import type { api } from "@/convex/_generated/api"
import type { AuditAction } from "@/convex/auditLog"
import { Badge } from "@/components/ui/badge"

export type AuditEntry = FunctionReturnType<typeof api.auditLogViewer.list>["page"][number]

/** Every `entityType` the Convex functions write. */
export const AUDIT_ENTITY_TYPES = [
  "patients",
  "appointments",
  "prescriptions",
  "labOrders",
  "labResults",
  "vaccinationRecords",
  "reports",
  "receipts",
  "files",
  "patientFiles",
  "patientInvitations",
  "telehealthAppointments",
  "telehealthAvailability",
  "telehealthExceptions",
  "doctors",
  "services",
  "vaccins",
  "whatsappLinks",
  "drafts",
  "appUsers",
  "auth",
] as const

const ROLE_VARIANT = {
  doctor: "default",
  admin: "destructive",
  patient: "outline",
  system: "outline",
} as const

export function RoleBadge({ role }: { role: keyof typeof ROLE_VARIANT }) {
  const t = useTranslations("admin.audit.roles")
  return <Badge variant={ROLE_VARIANT[role]}>{t(role)}</Badge>
}

/** Readable names for the codes stored in the log. */
export function useAuditLabels() {
  const t = useTranslations("admin.audit")
  return {
    action: (action: AuditAction) => t(`actions.${action}`),
    entity: (type: string) =>
      (AUDIT_ENTITY_TYPES as readonly string[]).includes(type)
        ? t(`entities.${type as (typeof AUDIT_ENTITY_TYPES)[number]}`)
        : type,
  }
}

/** Name of the account behind an entry, or null when it cannot be resolved. */
export function actorLabel(entry: AuditEntry): string | null {
  return entry.actorName ?? entry.actorEmail
}
