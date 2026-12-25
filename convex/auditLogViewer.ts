import { query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { getAuthenticatedAdmin } from "./authHelpers";
import { AUDIT_ACTIONS, type AuditAction } from "./auditLog";

// ==================== Admin: audit log viewer ====================

/** Most rows one page may read while it looks for matches of two filters. */
const MAX_ROWS_READ = 2000;

/** Audit action literals for the admin filter dropdown. */
export const actionTypes = query({
  args: {},
  handler: async (ctx) => {
    await getAuthenticatedAdmin(ctx);
    return [...AUDIT_ACTIONS];
  },
});

/**
 * Paginated audit log, newest first, with optional action, entity type and
 * actor filters. The first filter set picks the index; the others are applied
 * on that index, so a page can come back short. Each entry carries the
 * actor's name and email (one lookup per distinct actor on the page).
 */
export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    action: v.optional(v.string()),
    entityType: v.optional(v.string()),
    actorAuthUserId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await getAuthenticatedAdmin(ctx);

    const { action, entityType, actorAuthUserId } = args;
    const table = ctx.db.query("auditLogs");
    const indexed =
      action !== undefined
        ? table.withIndex("by_action", (q) => q.eq("action", action as AuditAction))
        : actorAuthUserId !== undefined
          ? table.withIndex("by_actorAuthUserId", (q) => q.eq("actorAuthUserId", actorAuthUserId))
          : entityType !== undefined
            ? table.withIndex("by_entityType", (q) => q.eq("entityType", entityType))
            : table.withIndex("by_timestamp");

    let rows = indexed.order("desc");
    if (action !== undefined && actorAuthUserId !== undefined) {
      rows = rows.filter((q) => q.eq(q.field("actorAuthUserId"), actorAuthUserId));
    }
    if ((action !== undefined || actorAuthUserId !== undefined) && entityType !== undefined) {
      rows = rows.filter((q) => q.eq(q.field("entityType"), entityType));
    }

    const result = await rows.paginate({ ...args.paginationOpts, maximumRowsRead: MAX_ROWS_READ });

    const actorIds = [...new Set(result.page.map((log) => log.actorAuthUserId))];
    const actors = new Map(
      await Promise.all(
        actorIds.map(async (authUserId) => {
          const appUser = await ctx.db
            .query("appUsers")
            .withIndex("by_authUserId", (q) => q.eq("authUserId", authUserId))
            .first();
          const name =
            appUser?.displayName ||
            [appUser?.firstName, appUser?.lastName].filter(Boolean).join(" ") ||
            null;
          return [authUserId, { name, email: appUser?.email ?? null }] as const;
        })
      )
    );

    return {
      ...result,
      page: result.page.map((log) => ({
        ...log,
        actorName: actors.get(log.actorAuthUserId)?.name ?? null,
        actorEmail: actors.get(log.actorAuthUserId)?.email ?? null,
      })),
    };
  },
});

// ==================== Retention purge (cron) ====================

/** This deployment has no paid tiers: every entry is kept for one year. */
export const RETENTION_DAYS = 365;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;
const PURGE_BATCH_SIZE = 500;

/** Daily: delete audit entries older than the retention period, in batches. */
export const retentionPurge = internalMutation({
  args: {},
  handler: async (ctx): Promise<{ deleted: number }> => {
    const old = await ctx.db
      .query("auditLogs")
      .withIndex("by_timestamp", (q) => q.lt("timestamp", Date.now() - RETENTION_MS))
      .take(PURGE_BATCH_SIZE);
    for (const log of old) await ctx.db.delete(log._id);
    if (old.length === PURGE_BATCH_SIZE) {
      await ctx.scheduler.runAfter(0, internal.auditLogViewer.retentionPurge, {});
    }
    return { deleted: old.length };
  },
});
