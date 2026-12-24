import { test, expect } from "@playwright/test";
import * as drafts from "@/convex/drafts";
import * as appointments from "@/convex/appointments";
import * as patients from "@/convex/patients";
import * as receipts from "@/convex/receipts";
import * as reports from "@/convex/reports";

// The Convex functions against a small database in memory.
type Row = Record<string, unknown> & { _id: string };

function createBackend() {
  const tables = new Map<string, Row[]>();
  let nextId = 0;
  const table = (name: string) => {
    if (!tables.has(name)) tables.set(name, []);
    return tables.get(name)!;
  };
  const find = (id: string) => {
    for (const rows of tables.values()) {
      const row = rows.find((r) => r._id === id);
      if (row) return { rows, row };
    }
    return null;
  };

  const query = (name: string) => {
    let rows = [...table(name)];
    let sortField: string | null = null;
    const chain = {
      withIndex(index: string, build?: (q: unknown) => unknown) {
        const q = {
          eq(field: string, value: unknown) {
            rows = rows.filter((r) => r[field] === value);
            return q;
          },
          lt(field: string, value: number) {
            rows = rows.filter((r) => (r[field] as number) < value);
            return q;
          },
        };
        build?.(q);
        if (index.endsWith("updatedAt")) sortField = "updatedAt";
        return chain;
      },
      order(direction: "asc" | "desc") {
        if (sortField) rows.sort((a, b) => (a[sortField!] as number) - (b[sortField!] as number));
        if (direction === "desc") rows.reverse();
        return chain;
      },
      take: async (n: number) => rows.slice(0, n),
      collect: async () => rows,
      first: async () => rows[0] ?? null,
      unique: async () => rows[0] ?? null,
    };
    return chain;
  };

  const insert = (name: string, value: Record<string, unknown>) => {
    const _id = `${name}_${++nextId}`;
    table(name).push({ ...value, _id });
    return _id;
  };

  const as = (user: string | null) => ({
    auth: { getUserIdentity: async () => (user ? { subject: user } : null) },
    scheduler: { runAfter: async () => {} },
    db: {
      get: async (id: string) => find(id)?.row ?? null,
      query,
      insert: async (name: string, value: Record<string, unknown>) => insert(name, value),
      patch: async (id: string, value: Record<string, unknown>) => void Object.assign(find(id)!.row, value),
      delete: async (id: string) => {
        const { rows, row } = find(id)!;
        rows.splice(rows.indexOf(row), 1);
      },
    },
  });

  return { table, insert, as };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- registered functions keep their handler here
const call = (fn: unknown, ctx: unknown, args: object = {}): Promise<any> => (fn as any)._handler(ctx, args);
const code = (work: Promise<unknown>) =>
  work.then(() => "accepted", (error: { data?: { code?: string } }) => error.data?.code ?? String(error));

function setup() {
  const backend = createBackend();
  const account = (user: string, role: string) => backend.insert("appUsers", { authUserId: user, role });
  account("doc_a", "doctor");
  account("doc_b", "doctor");
  account("mother", "patient");
  const doctorA = backend.insert("doctors", { authUserId: "doc_a" });
  const doctorB = backend.insert("doctors", { authUserId: "doc_b" });
  const patient = backend.insert("patients", { doctorId: doctorA, firstname: "Marie", lastname: "Test" });
  const other = backend.insert("patients", { doctorId: doctorB, firstname: "Jean", lastname: "Test" });
  return { ...backend, doctorA, patient, other, a: backend.as("doc_a"), b: backend.as("doc_b") };
}

const now = () => Date.now();

test.describe("only the author", () => {
  test("saves, lists, reads and discards it; the audit holds no content", async () => {
    const { a, patient, table } = setup();
    const key = { patientId: patient, formType: "consultation_new" };
    expect(await call(drafts.save, a, { ...key, payload: '{"v":{"motif":"Toux"}}', updatedAt: now() })).toMatchObject({ ok: true });
    const list = await call(drafts.list, a);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ patientName: "Marie Test", formType: "consultation_new" });
    expect(list[0]).not.toHaveProperty("payload");
    expect((await call(drafts.get, a, key)).payload).toContain("Toux");
    expect(await call(drafts.listForPatient, a, { patientId: patient })).toHaveLength(1);
    await call(drafts.markResumed, a, key);
    await call(drafts.remove, a, { ...key, reason: "discarded" });
    expect(await call(drafts.list, a)).toEqual([]);
    expect(table("auditLogs").map((r) => r.action)).toEqual(["draft.resume", "draft.discard"]);
    expect(JSON.stringify(table("auditLogs"))).not.toContain("Toux");
  });

  test("another doctor, a parent and a signed-out caller get nothing and write nothing", async () => {
    const { a, b, as, patient, table } = setup();
    const key = { patientId: patient, formType: "prescription" };
    const write = { ...key, payload: "{}", updatedAt: now() };
    await call(drafts.save, a, write);
    for (const [ctx, refusal] of [
      [b, "DRAFT_PATIENT_NOT_OWNED"],
      [as("mother"), "DRAFT_NOT_AUTHOR"],
      [as(null), "DRAFT_NOT_AUTHOR"],
    ] as const) {
      expect(await call(drafts.list, ctx)).toEqual([]);
      expect(await call(drafts.listForPatient, ctx, { patientId: patient })).toEqual([]);
      expect(await call(drafts.get, ctx, key)).toBeNull();
      expect(await code(call(drafts.save, ctx, write))).toBe(refusal);
      expect(await code(call(drafts.remove, ctx, { ...key, reason: "saved" }))).toBe(refusal);
      expect(await code(call(drafts.markResumed, ctx, key))).toBe(refusal);
    }
    expect(table("drafts")).toHaveLength(1);
  });

  test("a patient form needs a patient; the add-patient form takes none", async () => {
    const { a, patient } = setup();
    const write = { payload: "{}", updatedAt: now() };
    expect(await code(call(drafts.save, a, { ...write, formType: "report_new" }))).toBe("DRAFT_PATIENT_REQUIRED");
    expect(await code(call(drafts.save, a, { ...write, formType: "patient_new", patientId: patient }))).toBe("DRAFT_PATIENT_NOT_OWNED");
    expect(await code(call(drafts.save, a, { ...write, formType: "patient_new" }))).toBe("accepted");
  });
});

test.describe("last write wins", () => {
  test("an older write never replaces a newer one", async () => {
    const { a, patient, table } = setup();
    const key = { patientId: patient, formType: "consultation_new" };
    const t = now();
    await call(drafts.save, a, { ...key, payload: "new", updatedAt: t });
    expect(await call(drafts.save, a, { ...key, payload: "old", updatedAt: t - 1 })).toMatchObject({ ok: false, reason: "STALE" });
    expect(table("drafts")).toHaveLength(1);
    expect(table("drafts")[0].payload).toBe("new");
  });

  test("a device clock far ahead is brought back to the server's", async () => {
    const { a, patient, table } = setup();
    await call(drafts.save, a, { patientId: patient, formType: "prescription", payload: "{}", updatedAt: now() + 3_600_000 });
    expect(table("drafts")[0].updatedAt as number).toBeLessThanOrEqual(now() + 5_000);
  });

  test("a delete leaves a newer edit from another device", async () => {
    const { a, patient, table } = setup();
    const key = { patientId: patient, formType: "prescription" };
    const t = now();
    await call(drafts.save, a, { ...key, payload: "{}", updatedAt: t });
    expect(await call(drafts.remove, a, { ...key, reason: "saved", before: t - 60_000 })).toEqual({ deleted: false });
    expect(table("drafts")).toHaveLength(1);
  });

  test("a text over the size limit is refused without an error", async () => {
    const { a, patient, table } = setup();
    const result = await call(drafts.save, a, {
      patientId: patient, formType: "report_new", payload: "x".repeat(200_001), updatedAt: now(),
    });
    expect(result).toEqual({ ok: false, reason: "TOO_LARGE" });
    expect(table("drafts")).toEqual([]);
  });
});

test.describe("when it goes away", () => {
  test("after 30 days without a change", async () => {
    const { a, table, insert } = setup();
    const day = 24 * 60 * 60 * 1000;
    insert("drafts", { authorUserId: "doc_a", updatedAt: now() - 31 * day });
    const kept = insert("drafts", { authorUserId: "doc_a", updatedAt: now() - 29 * day });
    expect(await call(drafts.purgeExpired, a)).toEqual({ deleted: 1 });
    expect(table("drafts").map((r) => r._id)).toEqual([kept]);
  });

  test("with its patient, and only that one's", async () => {
    const { a, insert, table, doctorA, patient } = setup();
    const sibling = insert("patients", { doctorId: doctorA, firstname: "Luc", lastname: "Test" });
    for (const patientId of [patient, sibling]) {
      await call(drafts.save, a, { patientId, formType: "consultation_new", payload: "{}", updatedAt: now() });
    }
    await call(patients.remove, a, { patientId: patient });
    expect(table("drafts").map((r) => r.patientId)).toEqual([sibling]);
  });

  /** Everything that can be unfinished for the patient, then one save. */
  async function afterSave(save: (s: ReturnType<typeof setup> & { visit: string; report: string; receipt: string }) => Promise<unknown>) {
    const s = setup();
    const visit = s.insert("appointments", { doctorId: s.doctorA, patientId: s.patient });
    const report = s.insert("reports", { patientId: s.patient, content: "x" });
    const receipt = s.insert("receipts", { patientId: s.patient });
    const open: Array<[string, string?]> = [
      ["consultation_new"], ["consultation_edit", visit], ["prescription", visit], ["lab_order", visit],
      ["recommendation", visit], ["report_new"], ["report_edit", report], ["receipt_new"], ["receipt_edit", receipt],
    ];
    for (const [formType, targetId] of open) {
      await call(drafts.save, s.a, { patientId: s.patient, formType, targetId, payload: "{}", updatedAt: now() });
    }
    await call(drafts.save, s.a, { formType: "patient_new", payload: "{}", updatedAt: now() });
    await save({ ...s, visit, report, receipt });
    const left = s.table("drafts").map((r) => r.formType);
    return [...open.map(([formType]) => formType), "patient_new"].filter((formType) => !left.includes(formType));
  }

  test("with the save of its own form, and no other", async () => {
    expect(await afterSave((s) => call(appointments.create, s.a, { doctorId: s.doctorA, patientId: s.patient, motif: "Toux" }))).toEqual(["consultation_new"]);
    expect(await afterSave((s) => call(appointments.update, s.a, { appointmentId: s.visit, motif: "Toux" }))).toEqual(["consultation_edit"]);
    expect(await afterSave((s) => call(appointments.update, s.a, { appointmentId: s.visit, prescriptions: [] }))).toEqual(["prescription"]);
    expect(await afterSave((s) => call(appointments.update, s.a, { appointmentId: s.visit, labOrders: [] }))).toEqual(["lab_order"]);
    expect(await afterSave((s) => call(appointments.update, s.a, { appointmentId: s.visit, recommendation: "Repos" }))).toEqual(["recommendation"]);
    expect(await afterSave((s) => call(reports.create, s.a, { patientId: s.patient, reportType: "medical", content: "x" }))).toEqual(["report_new"]);
    expect(await afterSave((s) => call(reports.update, s.a, { reportId: s.report, content: "y" }))).toEqual(["report_edit"]);
    expect(await afterSave((s) => call(receipts.create, s.a, { patientId: s.patient }))).toEqual(["receipt_new"]);
    expect(await afterSave((s) => call(receipts.update, s.a, { receiptId: s.receipt, currency: "HTG" }))).toEqual(["receipt_edit"]);
    expect(await afterSave((s) => call(patients.create, s.a, { doctorId: s.doctorA, firstname: "A", lastname: "B" }))).toEqual(["patient_new"]);
  });

  test("a save that fails keeps it", async () => {
    expect(await afterSave((s) => call(appointments.update, s.a, { appointmentId: s.visit, temperature: 99 }).catch(() => {}))).toEqual([]);
  });
});
