import { defineTable } from "convex/server";
import { v } from "convex/values";

// ==================== Unfinished work (drafts buffer) ====================
//
// Autosaved, not-yet-saved forms. A draft is NOT part of the medical record:
// it is never printed, never shown in history, never reaches the patient
// portal, an AI model, search, embeddings or any export. It belongs to its
// author alone: every function in convex/drafts.ts reads and writes only the
// caller's own rows (parents never see one).
//
// One row per (author, patient, form, target). `payload` is the form values
// as an opaque JSON string written by the client (capped at
// DRAFT_PAYLOAD_MAX_BYTES; larger drafts stay on the device only).
// Rows expire 30 days after their last edit (daily cron).
//
// `patientId` is absent only for "patient_new" (the add-patient form: there
// is no patient yet).

export const DRAFT_FORM_TYPES = [
  "consultation_new",
  "consultation_edit",
  "prescription",
  "lab_order",
  "report_new",
  "report_edit",
  "recommendation",
  "patient_new",
  "receipt_new",
  "receipt_edit",
] as const;

export type DraftFormType = (typeof DRAFT_FORM_TYPES)[number];

/** Form types that belong to no patient yet. */
export const PATIENTLESS_FORM_TYPES: readonly DraftFormType[] = ["patient_new"];

export const draftFormTypeValidator = v.union(
  v.literal("consultation_new"),
  v.literal("consultation_edit"),
  v.literal("prescription"),
  v.literal("lab_order"),
  v.literal("report_new"),
  v.literal("report_edit"),
  v.literal("recommendation"),
  v.literal("patient_new"),
  v.literal("receipt_new"),
  v.literal("receipt_edit")
);

/** Server-side cap on the stored payload (UTF-16 length, about bytes for JSON). */
export const DRAFT_PAYLOAD_MAX_BYTES = 200_000;

/** A draft expires this long after its last edit. */
export const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const drafts = defineTable({
  // Better Auth user id of the author: the only account that can read it
  authorUserId: v.string(),
  // Absent for a patient that does not exist yet ("patient_new")
  patientId: v.optional(v.id("patients")),
  formType: draftFormTypeValidator,
  // The record the form edits or hangs off (appointment, report or receipt
  // id); absent for a brand-new record with no context
  targetId: v.optional(v.string()),
  payload: v.string(),
  // First autosave of this draft (client clock, clamped to server time)
  createdAt: v.number(),
  // Last autosave: last-write-wins key and the expiry clock
  updatedAt: v.number(),
})
  .index("by_author_key", ["authorUserId", "patientId", "formType", "targetId"])
  .index("by_author_updatedAt", ["authorUserId", "updatedAt"])
  .index("by_author_patient", ["authorUserId", "patientId"])
  .index("by_patientId", ["patientId"])
  .index("by_updatedAt", ["updatedAt"]);

export default drafts;
