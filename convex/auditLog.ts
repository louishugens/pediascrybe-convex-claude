import { MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

/**
 * Every action the audit log can hold.
 * KEEP IN SYNC with the `action` union on `auditLogs` in convex/schema.ts
 * (e2e/unit-audit.spec.ts compares the two lists).
 */
export const AUDIT_ACTIONS = [
  "patient.create", "patient.update", "patient.delete",
  "appointment.create", "appointment.update", "appointment.delete",
  "prescription.create", "prescription.update", "prescription.discontinue",
  "prescription.renew", "prescription.delete",
  "labOrder.create", "labOrder.update", "labOrder.cancel", "labOrder.delete",
  "labResult.create", "labResult.update", "labResult.delete",
  "vaccine.create", "vaccine.update", "vaccine.delete",
  "report.create", "report.update", "report.delete",
  "receipt.create", "receipt.update", "receipt.delete",
  "file.create", "file.delete",
  "invitation.create", "invitation.accept", "invitation.revoke",
  "portal.file_upload",
  "telehealth.book", "telehealth.confirm", "telehealth.cancel", "telehealth.join",
  "subscription.change", "doctor.update",
  "auth.sign_in_failed",
  "admin.role_change",
  "draft.resume", "draft.discard",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Stands in for an account that cannot be resolved. */
export const UNKNOWN_ACTOR = "unknown";

type AuditRole = "patient" | "doctor" | "admin" | "system";

type AuditEvent = {
  action: AuditAction;
  entityType: string;
  entityId: string;
  details?: string;
};

/**
 * Log an audit event.
 *
 * Call this in mutations that touch patient data. Never put patient names or
 * clinical content in it: only record ids, field names, counts and statuses.
 *
 * The record being saved matters more than its log line, so a failed write
 * is reported to the Convex logs (action and table only) and never thrown.
 */
export async function logAudit(
  ctx: MutationCtx,
  params: AuditEvent & { actorAuthUserId: string; actorRole: AuditRole }
) {
  try {
    await ctx.db.insert("auditLogs", { ...params, timestamp: Date.now() });
  } catch (error) {
    console.error(`[audit] could not record ${params.action} on ${params.entityType}`, error);
  }
}

/** The usual case: the doctor is the actor. */
export async function logDoctorAudit(
  ctx: MutationCtx,
  doctor: Pick<Doc<"doctors">, "authUserId"> | null,
  event: AuditEvent
) {
  await logAudit(ctx, {
    actorAuthUserId: doctor?.authUserId ?? UNKNOWN_ACTOR,
    actorRole: "doctor",
    ...event,
  });
}
