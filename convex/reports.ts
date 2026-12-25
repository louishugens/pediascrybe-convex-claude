import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { verifyDoctorOwnsPatient, verifyDoctorOwnsAppointment } from "./authHelpers";
import { logDoctorAudit } from "./auditLog";
import { clearDraftOnSave } from "./drafts";

// Get all reports for a patient
export const listByPatient = query({
  args: { patientId: v.id("patients") },
  handler: async (ctx, args) => {
    await verifyDoctorOwnsPatient(ctx, args.patientId);
    return await ctx.db
      .query("reports")
      .withIndex("by_patientId", (q) => q.eq("patientId", args.patientId))
      .order("desc")
      .collect();
  },
});

// Get report by ID
export const getById = query({
  args: { reportId: v.id("reports") },
  handler: async (ctx, args) => {
    const report = await ctx.db.get(args.reportId);
    if (!report) return null;
    if (report) await verifyDoctorOwnsPatient(ctx, report.patientId);

    const patient = await ctx.db.get(report.patientId);
    return { ...report, patient };
  },
});

// Create report
export const create = mutation({
  args: {
    patientId: v.id("patients"),
    reportType: v.union(v.literal("Report"), v.literal("Certificate"), v.literal("ReferenceNote")),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const { doctor } = await verifyDoctorOwnsPatient(ctx, args.patientId);
    const reportId = await ctx.db.insert("reports", {
      ...args,
      createdAt: Date.now(),
    });
    await clearDraftOnSave(ctx, {
      authorUserId: doctor.authUserId,
      patientId: args.patientId,
      formType: "report_new",
    });
    await logDoctorAudit(ctx, doctor, {
      action: "report.create",
      entityType: "reports",
      entityId: String(reportId),
      details: JSON.stringify({ patientId: String(args.patientId), reportType: args.reportType }),
    });
    return reportId;
  },
});

// Update report
export const update = mutation({
  args: {
    reportId: v.id("reports"),
    reportType: v.optional(v.union(v.literal("Report"), v.literal("Certificate"), v.literal("ReferenceNote"))),
    content: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { reportId, ...updates } = args;

    const report = await ctx.db.get(args.reportId);
    if (!report) throw new Error("Report not found");
    const { doctor } = await verifyDoctorOwnsPatient(ctx, report.patientId);

    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, v]) => v !== undefined)
    );

    await ctx.db.patch(reportId, filteredUpdates);
    await clearDraftOnSave(ctx, {
      authorUserId: doctor.authUserId,
      patientId: report.patientId,
      formType: "report_edit",
      targetId: String(reportId),
    });
    await logDoctorAudit(ctx, doctor, {
      action: "report.update",
      entityType: "reports",
      entityId: String(reportId),
      details: JSON.stringify({ fields: Object.keys(filteredUpdates) }),
    });
  },
});

// Delete report
export const remove = mutation({
  args: { reportId: v.id("reports") },
  handler: async (ctx, args) => {
    const report = await ctx.db.get(args.reportId);
    if (!report) throw new Error("Report not found");
    const { doctor } = await verifyDoctorOwnsPatient(ctx, report.patientId);
    await ctx.db.delete(args.reportId);
    await logDoctorAudit(ctx, doctor, {
      action: "report.delete",
      entityType: "reports",
      entityId: String(args.reportId),
    });
  },
});

// Alias functions for API compatibility
export const getReport = getById;
export const createReport = create;
export const updateReport = update;
export const deleteReport = remove;

