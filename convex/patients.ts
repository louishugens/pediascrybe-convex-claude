import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { paginationOptsValidator, PaginationResult } from "convex/server";
import { Doc, Id } from "./_generated/dataModel";
import { getAuthenticatedDoctor, verifyDoctorOwnsPatient } from "./authHelpers";
import { logDoctorAudit } from "./auditLog";
import { clearDraftOnSave, deleteDraftsForPatient } from "./drafts";

// Max search matches sent to the patient list.
const PATIENT_SEARCH_LIMIT = 50;

// Get all patients for a doctor
export const list = query({
  args: { doctorId: v.id("doctors") },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    if (doctor._id !== args.doctorId) throw new Error("Not authorized");
    return await ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", args.doctorId))
      .order("desc")
      .collect();
  },
});

// Get patients with search
export const listWithSearch = query({
  args: { 
    doctorId: v.id("doctors"),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    if (doctor._id !== args.doctorId) throw new Error("Not authorized");
    if (args.search && args.search.length > 0) {
      // Use search index for text search
      const searchResults = await ctx.db
        .query("patients")
        .withSearchIndex("search_patients", (q) => 
          q.search("firstname", args.search!).eq("doctorId", args.doctorId)
        )
        .collect();
      
      // Also search by lastname manually since search index is on firstname
      const allPatients = await ctx.db
        .query("patients")
        .withIndex("by_doctorId", (q) => q.eq("doctorId", args.doctorId))
        .collect();
      
      const searchLower = args.search.toLowerCase();
      const filteredByLastname = allPatients.filter(p => 
        p.lastname.toLowerCase().includes(searchLower) ||
        p.firstname.toLowerCase().includes(searchLower) ||
        (p.email && p.email.toLowerCase().includes(searchLower))
      );
      
      // Combine and dedupe results
      const seen = new Set<string>();
      const combined = [...searchResults, ...filteredByLastname].filter(p => {
        if (seen.has(p._id)) return false;
        seen.add(p._id);
        return true;
      });
      
      return combined;
    }
    
    return await ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", args.doctorId))
      .order("desc")
      .collect();
  },
});

// Patient list page without a search: one page at a time, newest first.
// The doctor comes from the auth identity (no doctorId argument).
export const listPage = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args): Promise<PaginationResult<Doc<"patients">>> => {
    const doctor = await getAuthenticatedDoctor(ctx);
    return await ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", doctor._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

// Lowercase and remove accents ("Éloïse" -> "eloise").
function foldForSearch(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Patient list page with a search. Same matching as the old listWithSearch:
//  1. the firstname search index results (relevance order), then
//  2. every patient whose firstname, lastname or email contains the term
//     (case-insensitive), in by_doctorId order.
// Additions (pure supersets): accents are ignored on both sides, and the
// term may also match "firstname lastname" as one string.
// The roster is read and filtered on the server; only the first 50 matches
// go to the browser, with the total so the UI can ask to refine.
export const search = query({
  args: { search: v.string() },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    const term = args.search.trim();
    if (term.length === 0) return { patients: [], totalMatches: 0 };

    const searchResults = await ctx.db
      .query("patients")
      .withSearchIndex("search_patients", (q) =>
        q.search("firstname", term).eq("doctorId", doctor._id)
      )
      .collect();

    const needle = foldForSearch(term);
    const substringMatches: Doc<"patients">[] = [];
    for await (const p of ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", doctor._id))) {
      if (
        foldForSearch(p.lastname).includes(needle) ||
        foldForSearch(p.firstname).includes(needle) ||
        (p.email && foldForSearch(p.email).includes(needle)) ||
        foldForSearch(`${p.firstname} ${p.lastname}`).includes(needle)
      ) {
        substringMatches.push(p);
      }
    }

    const seen = new Set<string>();
    const combined = [...searchResults, ...substringMatches].filter((p) => {
      if (seen.has(p._id)) return false;
      seen.add(p._id);
      return true;
    });

    return {
      patients: combined.slice(0, PATIENT_SEARCH_LIMIT),
      totalMatches: combined.length,
    };
  },
});

// Dashboard age/sex charts and patient total: only the two fields the charts
// read, for the authenticated doctor's patients.
export const getDemographics = query({
  args: {},
  handler: async (ctx) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    const rows: { birthdate: number; sex?: "male" | "female" }[] = [];
    for await (const p of ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", doctor._id))
      .order("desc")) {
      rows.push(p.sex ? { birthdate: p.birthdate, sex: p.sex } : { birthdate: p.birthdate });
    }
    return rows;
  },
});

// Dashboard immunization chart. Same buckets as the old chart computed from
// getPatientsWithVaccinationRecords (completed = 4+ records, partial = 1-3,
// pending = 0), but reads at most 4 records per patient and returns 3 numbers.
export const getImmunizationStatusCounts = query({
  args: {},
  handler: async (ctx) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    const patientIds: Id<"patients">[] = [];
    for await (const p of ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", doctor._id))) {
      patientIds.push(p._id);
    }
    const recordCounts = await Promise.all(
      patientIds.map(async (patientId) => {
        const records = await ctx.db
          .query("vaccinationRecords")
          .withIndex("by_patientId", (q) => q.eq("patientId", patientId))
          .take(4);
        return records.length;
      })
    );
    let completed = 0;
    let partial = 0;
    let pending = 0;
    for (const n of recordCounts) {
      if (n >= 4) completed++;
      else if (n > 0) partial++;
      else pending++;
    }
    return { completed, partial, pending };
  },
});

// Get recent patients (last 30 days)
export const listRecent = query({
  args: { doctorId: v.id("doctors") },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    if (doctor._id !== args.doctorId) throw new Error("Not authorized");
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    
    const patients = await ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", args.doctorId))
      .order("desc")
      .collect();
    
    return patients.filter(p => p.createdAt >= thirtyDaysAgo);
  },
});

// Get patient by ID
export const getById = query({
  args: { patientId: v.id("patients") },
  handler: async (ctx, args) => {
    await verifyDoctorOwnsPatient(ctx, args.patientId);
    return await ctx.db.get(args.patientId);
  },
});

// Get patient with appointments (each enriched with its prescriptions and lab orders)
export const getWithAppointments = query({
  args: { patientId: v.id("patients") },
  handler: async (ctx, args) => {
    await verifyDoctorOwnsPatient(ctx, args.patientId);
    const patient = await ctx.db.get(args.patientId);
    if (!patient) return null;

    const appointments = await ctx.db
      .query("appointments")
      .withIndex("by_patientId_startDate", (q) => q.eq("patientId", args.patientId))
      .order("desc")
      .take(10);

    const enriched = await Promise.all(appointments.map(async (apt) => {
      const [prescriptions, labOrders] = await Promise.all([
        ctx.db
          .query("prescriptions")
          .withIndex("by_appointmentId", (q) => q.eq("appointmentId", apt._id))
          .collect(),
        ctx.db
          .query("labOrders")
          .withIndex("by_appointmentId", (q) => q.eq("appointmentId", apt._id))
          .collect(),
      ]);
      return {
        ...apt,
        prescriptions: prescriptions.sort((a, b) => a.createdAt - b.createdAt),
        labOrders: labOrders.sort((a, b) => a.createdAt - b.createdAt),
      };
    }));

    return { ...patient, appointments: enriched };
  },
});

// Get patient count for doctor
export const count = query({
  args: { doctorId: v.id("doctors") },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    if (doctor._id !== args.doctorId) throw new Error("Not authorized");
    const patients = await ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", args.doctorId))
      .collect();
    return patients.length;
  },
});

// Create patient (with subscription limit check)
export const create = mutation({
  args: {
    doctorId: v.id("doctors"),
    firstname: v.string(),
    lastname: v.string(),
    birthdate: v.number(),
    birthWeight: v.optional(v.number()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    sex: v.optional(v.union(v.literal("male"), v.literal("female"))),
    mothername: v.optional(v.string()),
    profession: v.optional(v.string()),
    religion: v.optional(v.string()),
    allergies: v.optional(v.string()),
    history: v.optional(v.string()),
    bloodtype: v.optional(v.string()),
    electrophoresis: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    if (doctor._id !== args.doctorId) throw new Error("Not authorized");

    // Validate birthdate is reasonable
    const now = Date.now();
    if (args.birthdate > now) {
      throw new Error("Birthdate cannot be in the future");
    }
    const maxAge = 150 * 365 * 24 * 60 * 60 * 1000; // ~150 years
    if (args.birthdate < now - maxAge) {
      throw new Error("Birthdate is too far in the past");
    }

    // STANDALONE: billing removed — no patient limit.
    const createdAt = Date.now();
    const patientId = await ctx.db.insert("patients", {
      ...args,
      isCompleted: false,
      createdAt,
      updatedAt: createdAt,
    });
    // Unfinished work: the add-patient form's unfinished copy is done
    await clearDraftOnSave(ctx, { authorUserId: doctor.authUserId, formType: "patient_new" });
    await logDoctorAudit(ctx, doctor, {
      action: "patient.create",
      entityType: "patients",
      entityId: String(patientId),
    });
    return patientId;
  },
});

// Update patient
export const update = mutation({
  args: {
    patientId: v.id("patients"),
    firstname: v.optional(v.string()),
    lastname: v.optional(v.string()),
    birthdate: v.optional(v.number()),
    birthWeight: v.optional(v.number()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    sex: v.optional(v.union(v.literal("male"), v.literal("female"))),
    mothername: v.optional(v.string()),
    profession: v.optional(v.string()),
    religion: v.optional(v.string()),
    allergies: v.optional(v.string()),
    history: v.optional(v.string()),
    bloodtype: v.optional(v.string()),
    electrophoresis: v.optional(v.string()),
    isCompleted: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { doctor } = await verifyDoctorOwnsPatient(ctx, args.patientId);
    const { patientId, ...updates } = args;
    
    // Filter out undefined values
    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, v]) => v !== undefined)
    );
    
    await ctx.db.patch(patientId, {
      ...filteredUpdates,
      updatedAt: Date.now(),
    });
    await logDoctorAudit(ctx, doctor, {
      action: "patient.update",
      entityType: "patients",
      entityId: String(patientId),
      details: JSON.stringify({ fields: Object.keys(filteredUpdates) }),
    });
  },
});

// Get patients with vaccination records
export const getPatientsWithVaccinationRecords = query({
  args: { doctorId: v.id("doctors") },
  handler: async (ctx, args) => {
    const doctor = await getAuthenticatedDoctor(ctx);
    if (doctor._id !== args.doctorId) throw new Error("Not authorized");
    const patients = await ctx.db
      .query("patients")
      .withIndex("by_doctorId", (q) => q.eq("doctorId", args.doctorId))
      .collect();

    // Get vaccination records for each patient
    const patientsWithRecords = await Promise.all(
      patients.map(async (patient) => {
        const vaccinationRecords = await ctx.db
          .query("vaccinationRecords")
          .withIndex("by_patientId", (q) => q.eq("patientId", patient._id))
          .collect();
        return { ...patient, vaccinationRecords };
      })
    );
    
    return patientsWithRecords;
  },
});

// Delete patient
export const remove = mutation({
  args: { patientId: v.id("patients") },
  handler: async (ctx, args) => {
    const { doctor } = await verifyDoctorOwnsPatient(ctx, args.patientId);
    // Delete related records first
    const appointments = await ctx.db
      .query("appointments")
      .withIndex("by_patientId", (q) => q.eq("patientId", args.patientId))
      .collect();
    
    for (const apt of appointments) {
      // Delete files for each appointment
      const files = await ctx.db
        .query("files")
        .withIndex("by_appointmentId", (q) => q.eq("appointmentId", apt._id))
        .collect();
      for (const file of files) {
        await ctx.db.delete(file._id);
      }
      await ctx.db.delete(apt._id);
    }
    
    // Delete vaccination records
    const vaccRecords = await ctx.db
      .query("vaccinationRecords")
      .withIndex("by_patientId", (q) => q.eq("patientId", args.patientId))
      .collect();
    for (const record of vaccRecords) {
      await ctx.db.delete(record._id);
    }
    
    // Delete reports
    const reports = await ctx.db
      .query("reports")
      .withIndex("by_patientId", (q) => q.eq("patientId", args.patientId))
      .collect();
    for (const report of reports) {
      await ctx.db.delete(report._id);
    }
    
    // Delete receipts
    const receipts = await ctx.db
      .query("receipts")
      .withIndex("by_patientId", (q) => q.eq("patientId", args.patientId))
      .collect();
    for (const receipt of receipts) {
      await ctx.db.delete(receipt._id);
    }
    
    // Delete unfinished work written for this patient
    await deleteDraftsForPatient(ctx, args.patientId);

    // Finally delete patient
    await ctx.db.delete(args.patientId);
    await logDoctorAudit(ctx, doctor, {
      action: "patient.delete",
      entityType: "patients",
      entityId: String(args.patientId),
      details: JSON.stringify({
        appointmentsDeleted: appointments.length,
        vaccinationRecordsDeleted: vaccRecords.length,
        reportsDeleted: reports.length,
        receiptsDeleted: receipts.length,
      }),
    });
  },
});

// Alias functions for API compatibility
export const getPatient = getById;
export const getPatients = list;
export const getPatientsWithSearch = listWithSearch;
export const getRecentPatients = listRecent;
export const getPatientWithAppointments = getWithAppointments;
export const createPatient = create;
export const updatePatient = update;
export const deletePatient = remove;

