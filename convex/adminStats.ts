import {
  query,
  mutation,
  internalMutation,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { components, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { paginationOptsValidator, type PaginationResult } from "convex/server";
import { v } from "convex/values";
import { getAuthenticatedAdmin } from "./authHelpers";

// ==================== Platform counts (snapshot) ====================
//
// Counting patients and visits means reading every row, which a page load must
// not do. A daily job (convex/crons.ts) walks the tables a few hundred rows at
// a time and stores the totals in one `adminStatsSnapshots` row; the dashboard
// reads that row. An admin can also start a new count by hand.

const DAY_MS = 24 * 60 * 60 * 1000;
const ROWS_PER_STEP = 300;
const MONTHS_IN_TREND = 6;
/** A count that has not finished after this long is considered dead. */
const STALE_RUN_MS = 10 * 60 * 1000;

const COUNTED_TABLES = [
  "appUsers",
  "patients",
  "appointments",
  "files",
  "patientFiles",
  "patientAccounts",
  "telehealthAppointments",
] as const;
type CountedTable = (typeof COUNTED_TABLES)[number];
type CountedRow = { [T in CountedTable]: { table: T; row: Doc<T> } }[CountedTable];

/** "2026-12", in UTC. Empty for a value that is not a date (old imports). */
export function monthKey(timestamp: number): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 7);
}

/** The last months of the chart, oldest first. */
export function trendMonths(now: number): string[] {
  const date = new Date(now);
  return Array.from({ length: MONTHS_IN_TREND }, (_, i) =>
    monthKey(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - (MONTHS_IN_TREND - 1 - i), 1))
  );
}

/** Add one row to the running totals. */
export function tally(counts: Record<string, number>, item: CountedRow, now: number) {
  const add = (key: string) => {
    counts[key] = (counts[key] ?? 0) + 1;
  };
  const months = trendMonths(now);
  add(item.table);
  switch (item.table) {
    case "appUsers":
      add(`role_${item.row.role}`);
      break;
    case "patients": {
      if (item.row.portalEnabled) add("patients_portal");
      const month = monthKey(item.row.createdAt);
      if (months.includes(month)) add(`newPatients_${month}`);
      break;
    }
    case "appointments": {
      const { startDate } = item.row;
      if (startDate > now - 30 * DAY_MS && startDate <= now) add("appointments_last30Days");
      const month = monthKey(startDate);
      if (months.includes(month)) add(`visits_${month}`);
      break;
    }
    case "telehealthAppointments":
      if (item.row.status === "cancelled") add("telehealth_cancelled");
      break;
  }
}

async function currentSnapshot(ctx: QueryCtx | MutationCtx) {
  return await ctx.db
    .query("adminStatsSnapshots")
    .withIndex("by_key", (q) => q.eq("key", "current"))
    .first();
}

/** Start a count unless one is already running. The last totals stay readable. */
async function startRun(ctx: MutationCtx): Promise<{ started: boolean }> {
  const now = Date.now();
  const existing = await currentSnapshot(ctx);
  if (existing?.runStartedAt !== undefined && now - existing.runStartedAt < STALE_RUN_MS) {
    return { started: false };
  }
  if (existing) await ctx.db.patch(existing._id, { runStartedAt: now });
  else await ctx.db.insert("adminStatsSnapshots", { key: "current", runStartedAt: now });
  await ctx.scheduler.runAfter(0, internal.adminStats.countStep, {
    runStartedAt: now,
    step: 0,
    cursor: null,
    counts: {},
  });
  return { started: true };
}

/** Daily cron. */
export const startCount = internalMutation({
  args: {},
  handler: async (ctx) => await startRun(ctx),
});

/** "Update the figures" on the dashboard. */
export const refreshPlatformStats = mutation({
  args: {},
  handler: async (ctx) => {
    await getAuthenticatedAdmin(ctx);
    return await startRun(ctx);
  },
});

/** Count one batch of one table, then schedule the next. */
export const countStep = internalMutation({
  args: {
    runStartedAt: v.number(),
    step: v.number(),
    cursor: v.union(v.string(), v.null()),
    counts: v.record(v.string(), v.number()),
  },
  handler: async (ctx, args): Promise<null> => {
    const snapshot = await currentSnapshot(ctx);
    // A newer run took over
    if (!snapshot || snapshot.runStartedAt !== args.runStartedAt) return null;

    const table = COUNTED_TABLES[args.step];
    const counts = { ...args.counts };
    const result = await ctx.db
      .query(table)
      .paginate({ numItems: ROWS_PER_STEP, cursor: args.cursor });
    for (const row of result.page) {
      tally(counts, { table, row } as CountedRow, args.runStartedAt);
    }

    const step = result.isDone ? args.step + 1 : args.step;
    if (step >= COUNTED_TABLES.length) {
      await ctx.db.patch(snapshot._id, {
        counts,
        countedAt: args.runStartedAt,
        runStartedAt: undefined,
      });
      return null;
    }
    await ctx.scheduler.runAfter(0, internal.adminStats.countStep, {
      runStartedAt: args.runStartedAt,
      step,
      cursor: result.isDone ? null : result.continueCursor,
      counts,
    });
    return null;
  },
});

/** The dashboard: totals of the last count (null before the first one). */
export const getPlatformStats = query({
  args: {},
  handler: async (ctx) => {
    await getAuthenticatedAdmin(ctx);

    const snapshot = await currentSnapshot(ctx);
    const running = snapshot?.runStartedAt !== undefined;
    if (!snapshot?.counts || snapshot.countedAt === undefined) {
      return { running, countedAt: null, stats: null };
    }

    const { counts, countedAt } = snapshot;
    const n = (key: string) => counts[key] ?? 0;
    return {
      running,
      countedAt,
      stats: {
        doctors: { total: n("role_doctor") + n("role_admin"), admins: n("role_admin") },
        patients: { total: n("patients"), portalEnabled: n("patients_portal") },
        visits: { total: n("appointments"), last30Days: n("appointments_last30Days") },
        parents: { total: n("role_patient"), links: n("patientAccounts") },
        files: { total: n("files") + n("patientFiles"), fromParents: n("patientFiles") },
        videoVisits: { total: n("telehealthAppointments"), cancelled: n("telehealth_cancelled") },
        trend: trendMonths(countedAt).map((month) => ({
          month,
          visits: n(`visits_${month}`),
          newPatients: n(`newPatients_${month}`),
        })),
      },
    };
  },
});

// ==================== Directory (paginated lists) ====================

const personName = (person: { firstname: string; lastname: string } | null) =>
  person ? `${person.firstname} ${person.lastname}`.trim() : null;

const accountName = (user: Doc<"appUsers"> | null) =>
  user?.displayName?.trim() ||
  [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
  null;

/** Sign-in accounts, newest first, with their role and last sign-in on record. */
export const listAccounts = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await getAuthenticatedAdmin(ctx);

    const result = await ctx.db.query("appUsers").order("desc").paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (user) => {
        const [doctor, sessions] = await Promise.all([
          ctx.db
            .query("doctors")
            .withIndex("by_authUserId", (q) => q.eq("authUserId", user.authUserId))
            .first(),
          // Signing out deletes the session, so this is null after a sign-out.
          ctx.runQuery(components.betterAuth.adapter.findMany, {
            model: "session",
            where: [{ field: "userId", value: user.authUserId }],
            sortBy: { field: "createdAt", direction: "desc" },
            paginationOpts: { numItems: 1, cursor: null },
          }) as Promise<PaginationResult<{ createdAt: number }>>,
        ]);
        return {
          _id: user._id,
          name: accountName(user),
          email: user.email,
          role: user.role,
          hasDoctorProfile: doctor !== null,
          createdAt: user._creationTime,
          lastSignInAt: sessions.page[0]?.createdAt ?? null,
        };
      })
    );
    return { ...result, page };
  },
});

/** All patients, newest first. No clinical field. */
export const listPatients = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await getAuthenticatedAdmin(ctx);

    const result = await ctx.db.query("patients").order("desc").paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (patient) => ({
        _id: patient._id,
        name: personName(patient),
        sex: patient.sex ?? null,
        birthdate: patient.birthdate,
        portalEnabled: patient.portalEnabled ?? false,
        createdAt: patient.createdAt,
        doctorName: personName(await ctx.db.get(patient.doctorId)),
      }))
    );
    return { ...result, page };
  },
});

/** All visits, newest first. The reason for the visit is clinical: left out. */
export const listAppointments = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await getAuthenticatedAdmin(ctx);

    const result = await ctx.db.query("appointments").order("desc").paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (visit) => {
        const [patient, doctor] = await Promise.all([
          ctx.db.get(visit.patientId),
          ctx.db.get(visit.doctorId),
        ]);
        return {
          _id: visit._id,
          startDate: visit.startDate,
          status: visit.status ?? null,
          patientName: personName(patient),
          doctorName: personName(doctor),
        };
      })
    );
    return { ...result, page };
  },
});

/** Every link between a parent account and a child, newest first. */
export const listParents = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await getAuthenticatedAdmin(ctx);

    const result = await ctx.db.query("patientAccounts").order("desc").paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (link) => {
        const [patient, user] = await Promise.all([
          ctx.db.get(link.patientId),
          ctx.db
            .query("appUsers")
            .withIndex("by_authUserId", (q) => q.eq("authUserId", link.authUserId))
            .first(),
        ]);
        return {
          _id: link._id,
          accountDeleted: user === null,
          name: accountName(user),
          email: user?.email ?? null,
          relationship: link.relationship,
          isPrimary: link.isPrimary,
          createdAt: link.createdAt,
          childName: personName(patient),
        };
      })
    );
    return { ...result, page };
  },
});

/** Portal invitations, newest first. The token never leaves the server. */
export const listInvitations = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await getAuthenticatedAdmin(ctx);

    const now = Date.now();
    const result = await ctx.db
      .query("patientInvitations")
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (invitation) => ({
        _id: invitation._id,
        email: invitation.email,
        childName: personName(await ctx.db.get(invitation.patientId)),
        status:
          invitation.status === "pending" && invitation.expiresAt < now
            ? ("expired" as const)
            : invitation.status,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
      }))
    );
    return { ...result, page };
  },
});
