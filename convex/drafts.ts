import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { logAudit } from "./auditLog";
import {
  DRAFT_PAYLOAD_MAX_BYTES,
  DRAFT_TTL_MS,
  PATIENTLESS_FORM_TYPES,
  draftFormTypeValidator,
  type DraftFormType,
} from "./draftsSchema";

// ==================== Unfinished work (drafts buffer) ====================
//
// Secure by design: a draft is readable and writable by its AUTHOR only.
// Every function below resolves the caller to a doctor account and scopes
// every read and write by that account's authUserId. Parents (portal) and
// anonymous callers get empty answers from queries and refusals from
// mutations. Nothing here is reachable from print, history, the portal, AI
// context, search, embeddings or exports: those read the record tables, never
// `drafts` (e2e/unit-drafts-privacy.spec.ts checks that no other module reads
// the table).
//
// Errors are ConvexError({ code }), localized on the client (drafts.errors):
//   DRAFT_NOT_AUTHOR       the caller is not a doctor (parent, signed out)
//   DRAFT_PATIENT_NOT_OWNED the patient is not one of the caller's
//   DRAFT_PATIENT_REQUIRED a form type that needs a patient came without one

const LIST_LIMIT = 200;
const PURGE_BATCH = 500;
/** Small tolerance for client clocks running ahead of the server. */
const CLOCK_SKEW_MS = 5_000;

type Author = { authUserId: string; doctor: Doc<"doctors"> };

/**
 * The caller as a draft author, or null: only doctors (and admins with a
 * doctor profile) write drafts (the same
 * accounts that can save the records). Never throws: queries answer parents
 * and signed-out callers with nothing.
 */
async function resolveAuthor(ctx: QueryCtx | MutationCtx): Promise<Author | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  const appUser = await ctx.db
    .query("appUsers")
    .withIndex("by_authUserId", (q) => q.eq("authUserId", identity.subject))
    .first();
  if (!appUser || (appUser.role !== "doctor" && appUser.role !== "admin")) return null;
  const doctor = await ctx.db
    .query("doctors")
    .withIndex("by_authUserId", (q) => q.eq("authUserId", identity.subject))
    .first();
  if (!doctor) return null;
  return { authUserId: identity.subject, doctor };
}

async function requireAuthor(ctx: QueryCtx | MutationCtx): Promise<Author> {
  const author = await resolveAuthor(ctx);
  if (!author) throw new ConvexError({ code: "DRAFT_NOT_AUTHOR" });
  return author;
}

/** The form's patient must be the author's own; patientless forms carry none. */
async function requireOwnPatient(
  ctx: QueryCtx | MutationCtx,
  author: Author,
  key: { patientId?: Id<"patients">; formType: DraftFormType }
): Promise<void> {
  if (PATIENTLESS_FORM_TYPES.includes(key.formType)) {
    if (key.patientId !== undefined) throw new ConvexError({ code: "DRAFT_PATIENT_NOT_OWNED" });
    return;
  }
  if (key.patientId === undefined) throw new ConvexError({ code: "DRAFT_PATIENT_REQUIRED" });
  const patient = await ctx.db.get(key.patientId);
  if (!patient || patient.doctorId !== author.doctor._id) {
    throw new ConvexError({ code: "DRAFT_PATIENT_NOT_OWNED" });
  }
}

async function findByKey(
  ctx: QueryCtx | MutationCtx,
  authorUserId: string,
  key: { patientId?: Id<"patients">; formType: DraftFormType; targetId?: string }
) {
  return await ctx.db
    .query("drafts")
    .withIndex("by_author_key", (q) =>
      q
        .eq("authorUserId", authorUserId)
        .eq("patientId", key.patientId)
        .eq("formType", key.formType)
        .eq("targetId", key.targetId)
    )
    .first();
}

function patientDisplayName(patient: Doc<"patients">): string {
  return `${patient.firstname ?? ""} ${patient.lastname ?? ""}`.trim();
}

function summary(row: Doc<"drafts">, patientName: string | null) {
  return {
    _id: row._id,
    patientId: row.patientId ?? null,
    patientName,
    formType: row.formType,
    targetId: row.targetId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    expiresAt: row.updatedAt + DRAFT_TTL_MS,
  };
}

export type DraftSummary = ReturnType<typeof summary>;

/** The author's rows, newest first, minus any whose patient left the practice. */
async function summariesFor(ctx: QueryCtx, author: Author, rows: Doc<"drafts">[]) {
  const names = new Map<string, string | null>();
  const out: DraftSummary[] = [];
  for (const row of rows) {
    if (row.patientId === undefined) {
      // A new patient not saved yet: no name on the server (it is in the payload)
      out.push(summary(row, null));
      continue;
    }
    const key = String(row.patientId);
    if (!names.has(key)) {
      const patient = await ctx.db.get(row.patientId);
      names.set(key, patient && patient.doctorId === author.doctor._id ? patientDisplayName(patient) : null);
    }
    const name = names.get(key);
    if (name == null) continue;
    out.push(summary(row, name));
  }
  return out;
}

const keyArgs = {
  patientId: v.optional(v.id("patients")),
  formType: draftFormTypeValidator,
  targetId: v.optional(v.string()),
};

// ==================== Queries ====================

/** Every unfinished draft of the caller (no content), newest first. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const author = await resolveAuthor(ctx);
    if (!author) return [];
    const rows = await ctx.db
      .query("drafts")
      .withIndex("by_author_updatedAt", (q) => q.eq("authorUserId", author.authUserId))
      .order("desc")
      .take(LIST_LIMIT);
    return await summariesFor(ctx, author, rows);
  },
});

/** The caller's drafts for one patient (no content): the patient-page banner. */
export const listForPatient = query({
  args: { patientId: v.id("patients") },
  handler: async (ctx, args) => {
    const author = await resolveAuthor(ctx);
    if (!author) return [];
    const patient = await ctx.db.get(args.patientId);
    if (!patient || patient.doctorId !== author.doctor._id) return [];
    const rows = await ctx.db
      .query("drafts")
      .withIndex("by_author_patient", (q) =>
        q.eq("authorUserId", author.authUserId).eq("patientId", args.patientId)
      )
      .take(LIST_LIMIT);
    rows.sort((a, b) => b.updatedAt - a.updatedAt);
    return await summariesFor(ctx, author, rows);
  },
});

/** One draft with its content: only ever the caller's own. */
export const get = query({
  args: keyArgs,
  handler: async (ctx, args) => {
    const author = await resolveAuthor(ctx);
    if (!author) return null;
    const row = await findByKey(ctx, author.authUserId, args);
    if (!row) return null;
    let name: string | null = null;
    if (row.patientId !== undefined) {
      const patient = await ctx.db.get(row.patientId);
      if (!patient || patient.doctorId !== author.doctor._id) return null;
      name = patientDisplayName(patient);
    }
    return { ...summary(row, name), payload: row.payload };
  },
});

// ==================== Mutations ====================

/**
 * Upsert the caller's draft, last-write-wins on `updatedAt`. Refusals are
 * returned, not thrown: a stale or oversized write is a normal outcome the
 * client handles quietly (it keeps the draft on the device).
 */
export const save = mutation({
  args: {
    ...keyArgs,
    payload: v.string(),
    updatedAt: v.number(),
    createdAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const author = await requireAuthor(ctx);
    await requireOwnPatient(ctx, author, args);

    if (args.payload.length > DRAFT_PAYLOAD_MAX_BYTES) {
      return { ok: false as const, reason: "TOO_LARGE" as const };
    }

    const now = Date.now();
    const updatedAt = Math.min(args.updatedAt, now + CLOCK_SKEW_MS);
    const existing = await findByKey(ctx, author.authUserId, args);
    if (existing) {
      if (existing.updatedAt >= updatedAt) {
        return { ok: false as const, reason: "STALE" as const, updatedAt: existing.updatedAt };
      }
      await ctx.db.patch(existing._id, { payload: args.payload, updatedAt });
      return { ok: true as const, updatedAt };
    }

    await ctx.db.insert("drafts", {
      authorUserId: author.authUserId,
      ...(args.patientId !== undefined ? { patientId: args.patientId } : {}),
      formType: args.formType,
      ...(args.targetId !== undefined ? { targetId: args.targetId } : {}),
      payload: args.payload,
      createdAt: Math.min(args.createdAt ?? updatedAt, updatedAt),
      updatedAt,
    });
    return { ok: true as const, updatedAt };
  },
});

/**
 * Delete the caller's draft. `reason: "saved"` is the form's own cleanup
 * after a successful save (no audit: the record save is audited);
 * `"discarded"` is the doctor throwing the draft away (audited, metadata
 * only). `before` guards against deleting a newer edit from another device.
 */
export const remove = mutation({
  args: {
    ...keyArgs,
    reason: v.union(v.literal("saved"), v.literal("discarded")),
    before: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const author = await requireAuthor(ctx);
    await requireOwnPatient(ctx, author, args);
    const existing = await findByKey(ctx, author.authUserId, args);
    const deletable =
      existing && (args.before === undefined || existing.updatedAt <= args.before + CLOCK_SKEW_MS);
    if (existing && deletable) await ctx.db.delete(existing._id);
    if (args.reason === "discarded") {
      await logAudit(ctx, {
        actorAuthUserId: author.authUserId,
        actorRole: "doctor",
        action: "draft.discard",
        entityType: "drafts",
        entityId: existing ? String(existing._id) : String(args.patientId ?? args.formType),
        details: JSON.stringify({ patientId: args.patientId ? String(args.patientId) : null, formType: args.formType }),
      });
    }
    return { deleted: !!deletable };
  },
});

/** Audit trail for a resumed draft (metadata only, never content). */
export const markResumed = mutation({
  args: keyArgs,
  handler: async (ctx, args) => {
    const author = await requireAuthor(ctx);
    await requireOwnPatient(ctx, author, args);
    const existing = await findByKey(ctx, author.authUserId, args);
    await logAudit(ctx, {
      actorAuthUserId: author.authUserId,
      actorRole: "doctor",
      action: "draft.resume",
      entityType: "drafts",
      entityId: existing ? String(existing._id) : String(args.patientId ?? args.formType),
      details: JSON.stringify({ patientId: args.patientId ? String(args.patientId) : null, formType: args.formType }),
    });
  },
});

// ==================== Hooks for other modules ====================

/** Drop every draft of a patient (any author): called when the patient is deleted. */
export async function deleteDraftsForPatient(ctx: MutationCtx, patientId: Id<"patients">) {
  const rows = await ctx.db
    .query("drafts")
    .withIndex("by_patientId", (q) => q.eq("patientId", patientId))
    .collect();
  for (const row of rows) await ctx.db.delete(row._id);
  return rows.length;
}

/**
 * Server-side delete-on-save: the record mutation removes its author's
 * draft in the same transaction, so a save replayed from the offline queue
 * still clears the draft even when the form is long gone.
 */
export async function clearDraftOnSave(
  ctx: MutationCtx,
  key: {
    authorUserId: string | undefined;
    patientId?: Id<"patients">;
    formType: DraftFormType;
    targetId?: string;
  }
) {
  if (!key.authorUserId) return;
  const row = await findByKey(ctx, key.authorUserId, key);
  if (row) await ctx.db.delete(row._id);
}

// ==================== Crons ====================

/** Daily: drafts untouched for 30 days expire. Batched; a backlog drains across days. */
export const purgeExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - DRAFT_TTL_MS;
    const old = await ctx.db
      .query("drafts")
      .withIndex("by_updatedAt", (q) => q.lt("updatedAt", cutoff))
      .take(PURGE_BATCH);
    for (const row of old) await ctx.db.delete(row._id);
    return { deleted: old.length };
  },
});
