import { test, expect } from "@playwright/test";
import { betterAuth } from "better-auth/minimal";
import { memoryAdapter } from "better-auth/adapters/memory";
import schema from "@/convex/schema";
import { AUDIT_ACTIONS, logAudit } from "@/convex/auditLog";
import * as adminSetup from "@/convex/adminSetup";
import * as adminStats from "@/convex/adminStats";
import * as appointments from "@/convex/appointments";
import * as auditLogViewer from "@/convex/auditLogViewer";
import * as drafts from "@/convex/drafts";
import * as files from "@/convex/files";
import * as invitations from "@/convex/invitations";
import * as patients from "@/convex/patients";
import * as portal from "@/convex/portal";
import * as receipts from "@/convex/receipts";
import * as reports from "@/convex/reports";
import * as signInAudit from "@/convex/signInAudit";
import * as vaccines from "@/convex/vaccines";
import { AUDIT_ENTITY_TYPES } from "@/components/admin/audit-entry";
import { call, createBackend } from "./convex-memory";

const DAY = 24 * 60 * 60 * 1000;

function setup() {
  const backend = createBackend();
  for (const [user, role] of [["doc", "doctor"], ["boss", "admin"], ["mother", "patient"]]) {
    backend.insert("appUsers", { authUserId: user, role, email: `${user}@example.com`, displayName: `Name ${user}` });
  }
  const doctor = backend.insert("doctors", { authUserId: "doc", firstname: "Rose", lastname: "Doc" });
  backend.insert("doctors", { authUserId: "boss", firstname: "Paul", lastname: "Boss" });
  const patient = backend.insert("patients", { doctorId: doctor, firstname: "Marie", lastname: "Secret", createdAt: Date.now() });
  backend.insert("patientAccounts", { authUserId: "mother", patientId: patient });
  const log = () => backend.table("auditLogs");
  return {
    ...backend, doctor, patient, log,
    doc: backend.as("doc"), boss: backend.as("boss"), mother: backend.as("mother"),
    actions: () => log().map((row) => row.action),
  };
}

test.describe("what is recorded", () => {
  test("each save leaves its entry, with ids and field names only", async () => {
    const s = setup();
    const { doc, patient, doctor } = s;
    await call(patients.update, doc, { patientId: patient, allergies: "Arachide", phone: "555" });
    const visit = await call(appointments.create, doc, { doctorId: doctor, patientId: patient, motif: "Toux" });
    await call(appointments.update, doc, {
      appointmentId: visit, findings: "Bronchite",
      prescriptions: [{ drug: "Amoxicilline", count: 1, unit: "boite", posology: "2 par jour" }],
      labOrders: [{ examName: "Hemogramme" }],
    });
    const file = await call(files.create, doc, { appointmentId: visit, url: "https://x/radio.png", name: "radio.png", fileType: "IMAGE" });
    await call(files.remove, doc, { fileId: file });
    const report = await call(reports.create, doc, { patientId: patient, reportType: "Report", content: "Bronchite" });
    await call(reports.remove, doc, { reportId: report });
    const receipt = await call(receipts.create, doc, { patientId: patient, cost: 1500 });
    await call(receipts.update, doc, { receiptId: receipt, currency: "HTG" });
    const shot = await call(vaccines.createRecord, doc, {
      patientId: patient, vaccinId: "v", doseId: "d", date: 1, expiration: 2, manufacturer: "Sanofi", lotNumber: "L1", dosage: "1", route: "IM", site: "bras",
    });
    await call(vaccines.removeRecord, doc, { recordId: shot });
    const invitation = await call(invitations.createInvitation, doc, { patientId: patient, email: "aunt@example.com" });
    await call(invitations.revokeInvitation, doc, { invitationId: invitation });
    const upload = await call(portal.uploadPatientFile, s.mother, { patientId: patient, url: "https://x/radio.png", name: "radio.png", fileType: "PDF" });
    await call(portal.deletePatientFile, s.mother, { fileId: upload });
    await call(appointments.remove, doc, { appointmentId: visit });
    await call(patients.remove, doc, { patientId: patient });

    expect(s.actions()).toEqual([
      "patient.update", "appointment.create", "appointment.update", "prescription.update", "labOrder.update",
      "file.create", "file.delete", "report.create", "report.delete", "receipt.create", "receipt.update",
      "vaccine.create", "vaccine.delete", "invitation.create", "invitation.revoke",
      "portal.file_upload", "file.delete", "appointment.delete", "patient.delete",
    ]);
    expect(s.log()[0]).toMatchObject({
      actorAuthUserId: "doc", actorRole: "doctor", entityType: "patients", entityId: patient,
      details: JSON.stringify({ fields: ["allergies", "phone"] }),
    });
    expect(s.log()[15]).toMatchObject({ actorAuthUserId: "mother", actorRole: "patient" });
    const text = JSON.stringify(s.log());
    for (const secret of ["Marie", "Secret", "Arachide", "555", "Toux", "Bronchite", "Amoxicilline", "Hemogramme", "radio", "Sanofi", "aunt", "1500"]) {
      expect(text).not.toContain(secret);
    }
    for (const row of s.log()) expect(AUDIT_ENTITY_TYPES).toContain(row.entityType);
  });

  test("a failed audit write never fails the save", async () => {
    const s = setup();
    const broken = {
      ...s.doc,
      db: {
        ...s.doc.db,
        insert: async (table: string, value: Record<string, unknown>) => {
          if (table === "auditLogs") throw new Error("audit is down");
          return s.insert(table, value);
        },
      },
    };
    const id = await call(patients.create, broken, { doctorId: s.doctor, firstname: "A", lastname: "B", birthdate: Date.now() - DAY });
    expect(s.table("patients").map((p) => p._id)).toContain(id);
    expect(s.log()).toEqual([]);
  });

  test("the action list and the schema hold the same codes", () => {
    const { action } = schema.tables.auditLogs.validator.fields;
    expect(action.members.map((m) => m.value).sort()).toEqual([...AUDIT_ACTIONS].sort());
  });
});

test.describe("refused sign-in", () => {
  test("the hook records it without the address, and never changes the answer", async () => {
    const s = setup();
    let down = false;
    const ctx = {
      runAction: async () => {},
      runMutation: async (_ref: unknown, args: object) => {
        if (down) throw new Error("convex is down");
        return await call(signInAudit.recordFailure, s.as(null), args);
      },
    };
    const auth = betterAuth({
      baseURL: "http://localhost:3000",
      secret: "a-secret-for-this-test-only-0123456789",
      database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
      emailAndPassword: { enabled: true },
      logger: { disabled: true },
      hooks: signInAudit.signInAuditHooks(ctx as never),
    });
    await auth.api.signUpEmail({ body: { email: "doc@example.com", password: "right-password", name: "Doc" } });
    const signIn = (email: string, password: string) =>
      auth.handler(new Request("http://localhost:3000/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password }),
      }));

    const accepted = await signIn("doc@example.com", "right-password");
    expect(accepted.status).toBe(200);
    expect(accepted.headers.get("set-cookie")).toContain("session_token");
    expect(s.log()).toEqual([]);

    expect((await signIn("Doc@example.com", "wrong-password")).status).toBe(401);
    expect((await signIn("nobody@example.com", "wrong-password")).status).toBe(401);
    expect(s.log().map((r) => [r.action, r.actorAuthUserId, r.details])).toEqual([
      ["auth.sign_in_failed", "doc", '{"reason":"INVALID_EMAIL_OR_PASSWORD"}'],
      ["auth.sign_in_failed", "unknown", '{"reason":"UNKNOWN_ACCOUNT"}'],
    ]);
    expect(JSON.stringify(s.log())).not.toContain("example.com");

    down = true;
    expect((await signIn("doc@example.com", "wrong-password")).status).toBe(401);
    expect((await signIn("doc@example.com", "right-password")).status).toBe(200);
  });

  test("a burst is capped per account", async () => {
    const s = setup();
    for (let i = 0; i < signInAudit.MAX_FAILURES + 5; i++) {
      await call(signInAudit.recordFailure, s.as(null), { email: "doc@example.com" });
    }
    expect(s.log()).toHaveLength(signInAudit.MAX_FAILURES);
  });
});

test.describe("retention", () => {
  test("entries older than one year go, the others stay", async () => {
    const s = setup();
    s.insert("auditLogs", { timestamp: Date.now() - 366 * DAY });
    const kept = s.insert("auditLogs", { timestamp: Date.now() - 364 * DAY });
    expect(await call(auditLogViewer.retentionPurge, s.as(null))).toEqual({ deleted: 1 });
    expect(s.log().map((r) => r._id)).toEqual([kept]);
  });
});

test.describe("admin only", () => {
  const page = { paginationOpts: { numItems: 25, cursor: null } };
  const adminFunctions: [string, unknown, object][] = [
    ...Object.entries(adminStats)
      .filter(([, fn]) => (fn as { isPublic?: boolean }).isPublic)
      .map(([name, fn]) => [name, fn, name.startsWith("list") ? page : {}] as [string, unknown, object]),
    ["auditLogViewer.list", auditLogViewer.list, page],
    ["auditLogViewer.actionTypes", auditLogViewer.actionTypes, {}],
  ];

  test("every admin function refuses a doctor, a parent and a signed-out caller", async () => {
    const s = setup();
    expect(adminFunctions.length).toBe(9);
    for (const [name, fn, args] of adminFunctions) {
      for (const user of ["doc", "mother", null]) {
        await expect(call(fn, s.as(user), args), `${name} as ${user}`).rejects.toThrow(/Not auth/);
      }
    }
    expect(s.table("adminStatsSnapshots")).toEqual([]);
  });

  test("setRole is internal, refuses a parent, and records the change", async () => {
    const s = setup();
    expect((adminSetup.setRole as unknown as { isInternal?: boolean }).isInternal).toBe(true);
    await expect(call(adminSetup.setRole, s.as(null), { email: "mother@example.com", role: "admin" })).rejects.toThrow(/parent/);
    await expect(call(adminSetup.setRole, s.as(null), { email: "x@example.com", role: "admin" })).rejects.toThrow(/No account/);
    expect(await call(adminSetup.setRole, s.as(null), { email: " Doc@Example.com ", role: "admin" })).toMatchObject({
      previousRole: "doctor", role: "admin", hasDoctorProfile: true,
    });
    expect(s.actions()).toEqual(["admin.role_change"]);
    // The new admin reads the log and still works as a doctor
    expect((await call(auditLogViewer.list, s.doc, page)).page).toHaveLength(1);
    await call(patients.update, s.doc, { patientId: s.patient, phone: "1" });
    await call(drafts.save, s.doc, { formType: "patient_new", payload: "{}", updatedAt: Date.now() });
    expect(await call(drafts.list, s.doc)).toHaveLength(1);
  });

  test("the log is newest first, filtered, with the account's name", async () => {
    const s = setup();
    for (const [actor, action, entityType] of [
      ["doc", "patient.create", "patients"], ["mother", "file.delete", "patientFiles"],
      ["doc", "file.delete", "files"], ["gone", "patient.create", "patients"],
    ] as const) {
      await logAudit(s.doc as never, { actorAuthUserId: actor, actorRole: "doctor", action, entityType, entityId: "1" });
    }
    const list = async (args: object) =>
      (await call(auditLogViewer.list, s.boss, { ...page, ...args })).page.map((r: { actorName: string; entityType: string }) => [r.actorName, r.entityType]);
    expect(await list({})).toEqual([[null, "patients"], ["Name doc", "files"], ["Name mother", "patientFiles"], ["Name doc", "patients"]]);
    expect(await list({ action: "file.delete" })).toEqual([["Name doc", "files"], ["Name mother", "patientFiles"]]);
    expect(await list({ action: "file.delete", entityType: "files" })).toEqual([["Name doc", "files"]]);
    expect(await list({ entityType: "patients" })).toEqual([[null, "patients"], ["Name doc", "patients"]]);
    expect(await list({ actorAuthUserId: "mother" })).toEqual([["Name mother", "patientFiles"]]);
  });
});

test.describe("dashboard figures", () => {
  test("counted in batches, then read from one row", async () => {
    const s = setup();
    for (let i = 0; i < 700; i++) {
      s.insert("appointments", { doctorId: s.doctor, patientId: s.patient, startDate: Date.now() - (i < 10 ? 1 : 400) * DAY });
    }
    expect((await call(adminStats.getPlatformStats, s.boss)).stats).toBeNull();
    expect(await call(adminStats.refreshPlatformStats, s.boss)).toEqual({ started: true });
    expect(await call(adminStats.refreshPlatformStats, s.boss)).toEqual({ started: false });

    let steps = 0;
    while (s.scheduled.length > 0) {
      await call(adminStats.countStep, s.as(null), s.scheduled.shift()!);
      steps++;
    }
    expect(steps).toBe(9); // seven tables, 700 visits in three batches
    const { running, stats } = await call(adminStats.getPlatformStats, s.boss);
    expect(running).toBe(false);
    expect(stats).toMatchObject({
      doctors: { total: 2, admins: 1 },
      patients: { total: 1, portalEnabled: 0 },
      visits: { total: 700, last30Days: 10 },
      parents: { total: 1, links: 1 },
    });
    expect(stats.trend).toHaveLength(6);
    expect(stats.trend.at(-1).newPatients).toBe(1);
  });

  test("months cross the year, and a broken date does not stop the count", () => {
    expect(adminStats.trendMonths(Date.UTC(2027, 1, 28))).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
    const counts = {};
    adminStats.tally(counts, { table: "appointments", row: { startDate: NaN } as never }, Date.now());
    expect(counts).toEqual({ appointments: 1 });
  });
});
