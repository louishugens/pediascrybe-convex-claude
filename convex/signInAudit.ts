import { v } from "convex/values";
import type { GenericCtx } from "@convex-dev/better-auth";
import { requireActionCtx } from "@convex-dev/better-auth/utils";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { logAudit, UNKNOWN_ACTOR } from "./auditLog";

// Refused sign-ins, in the audit log. The email is resolved to an account id
// and then dropped: the entry carries no address and no credential.

const SIGN_IN_PATH = "/sign-in/email";
/** At most this many entries per account in one window: a burst cannot fill the log. */
export const MAX_FAILURES = 20;
export const WINDOW_MS = 15 * 60 * 1000;

/**
 * `hooks` for convex/auth.ts. The `after` hook also runs when the endpoint
 * refused the request. It only records: it never changes the answer, and an
 * error in it never blocks a sign-in.
 */
export const signInAuditHooks = (ctx: GenericCtx<DataModel>) => ({
  after: createAuthMiddleware(async (c) => {
    if (c.path !== SIGN_IN_PATH || !(c.context.returned instanceof APIError)) return;
    try {
      const email = (c.body as { email?: unknown } | undefined)?.email;
      const reason = c.context.returned.body?.code;
      await requireActionCtx(ctx).runMutation(internal.signInAudit.recordFailure, {
        email: typeof email === "string" ? email : undefined,
        reason: typeof reason === "string" ? reason : undefined,
      });
    } catch (error) {
      console.error("[audit] could not record a refused sign-in", error);
    }
  }),
});

export const recordFailure = internalMutation({
  args: { email: v.optional(v.string()), reason: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const email = args.email?.trim().toLowerCase();
    const appUser = email
      ? await ctx.db
          .query("appUsers")
          .withIndex("by_email", (q) => q.eq("email", email))
          .first()
      : null;
    const account = appUser?.authUserId ?? UNKNOWN_ACTOR;

    const recent = await ctx.db
      .query("auditLogs")
      .withIndex("by_entityType_entityId", (q) => q.eq("entityType", "auth").eq("entityId", account))
      .order("desc")
      .take(MAX_FAILURES);
    if (recent.length === MAX_FAILURES && recent[MAX_FAILURES - 1].timestamp > Date.now() - WINDOW_MS) {
      return;
    }

    await logAudit(ctx, {
      actorAuthUserId: account,
      actorRole: appUser?.role ?? "system",
      action: "auth.sign_in_failed",
      entityType: "auth",
      entityId: account,
      details: JSON.stringify({ reason: appUser ? (args.reason ?? "UNKNOWN") : "UNKNOWN_ACCOUNT" }),
    });
  },
});
