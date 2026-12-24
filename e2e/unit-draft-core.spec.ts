import { test, expect } from "@playwright/test";
import { ConvexError } from "convex/values";
import {
  buildPayload,
  conflictingFields,
  createDebouncer,
  draftKey,
  draftResumeHref,
  isExpiringSoon,
  isPermanentDraftRefusal,
  parsePayload,
  payloadTooLarge,
  pickDraft,
  stableStringify,
  DRAFT_PAYLOAD_MAX_BYTES,
  DRAFT_TTL_MS,
} from "@/lib/drafts/core";
import * as server from "@/convex/draftsSchema";

const DAY = 24 * 60 * 60 * 1000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.describe("autosave timer", () => {
  test("runs once, after the last change", async () => {
    let runs = 0;
    const d = createDebouncer(() => runs++, 60);
    d.schedule();
    await wait(30);
    d.schedule();
    await wait(40);
    expect(runs).toBe(0);
    await wait(60);
    expect(runs).toBe(1);
    expect(d.pending()).toBe(false);
  });

  test("flush runs at once, and only when a change waits", async () => {
    let runs = 0;
    const d = createDebouncer(() => runs++, 20);
    d.flush();
    expect(runs).toBe(0);
    d.schedule();
    d.flush();
    expect(runs).toBe(1);
    await wait(50);
    expect(runs).toBe(1);
  });

  test("cancel drops the waiting run", async () => {
    let runs = 0;
    const d = createDebouncer(() => runs++, 20);
    d.schedule();
    d.cancel();
    await wait(50);
    expect(runs).toBe(0);
  });
});

test.describe("stored values", () => {
  test("key order and undefined do not count; a date is kept as text", () => {
    expect(stableStringify({ b: 1, a: "x", c: undefined })).toBe(stableStringify({ a: "x", b: 1 }));
    expect(stableStringify({ weight: Number.NaN })).toBe('{"weight":null}');
    const date = new Date("2026-12-24T10:00:00Z");
    expect(stableStringify({ date })).toBe(stableStringify({ date: date.toISOString() }));
  });

  test("values and opening values round-trip", () => {
    const payload = buildPayload({ motif: "Fièvre", height: undefined }, { motif: "" });
    expect(parsePayload(payload)).toEqual({ v: { motif: "Fièvre" }, b: { motif: "" } });
    expect(parsePayload("not json")).toBeNull();
    expect(parsePayload('{"x":1}')).toBeNull();
  });

  test("the limits are the server's", () => {
    expect(DRAFT_PAYLOAD_MAX_BYTES).toBe(server.DRAFT_PAYLOAD_MAX_BYTES);
    expect(DRAFT_TTL_MS).toBe(server.DRAFT_TTL_MS);
    expect(payloadTooLarge("x".repeat(200_000))).toBe(false);
    expect(payloadTooLarge("x".repeat(200_001))).toBe(true);
  });
});

test.describe("conflicts with the saved record", () => {
  test("lists the fields saved since the work started", () => {
    expect(
      conflictingFields(
        { motif: "Toux", findings: "", weight: 12 },
        { motif: "Toux", findings: "Bronchiolite", weight: 12 },
        { motif: "Toux sèche", findings: "", weight: 12.5 }
      )
    ).toEqual([{ field: "findings", server: "Bronchiolite", draft: "" }]);
  });

  test("a new record has none", () => {
    expect(conflictingFields(undefined, { a: 1 }, { a: 2 })).toEqual([]);
  });
});

test.describe("which copy counts", () => {
  const device = (updatedAt: number, synced: 0 | 1 = 1, deletedAt?: number) => ({ updatedAt, synced, deletedAt });

  test("the newest one", () => {
    expect(pickDraft(device(2), { updatedAt: 1 })?.from).toBe("device");
    expect(pickDraft(device(1), { updatedAt: 2 })?.from).toBe("server");
    expect(pickDraft(null, { updatedAt: 2 })?.from).toBe("server");
    expect(pickDraft(null, null)).toBeNull();
  });

  test("a copy that the server no longer has was saved or discarded elsewhere", () => {
    expect(pickDraft(device(1, 1), null)).toBeNull();
    // Never sent, or the server did not answer: it stays
    expect(pickDraft(device(1, 0), null)?.from).toBe("device");
    expect(pickDraft(device(1, 1), undefined)?.from).toBe("device");
  });

  test("a copy deleted here does not come back from the server", () => {
    expect(pickDraft(device(1, 0, 5), { updatedAt: 1 })).toBeNull();
    expect(pickDraft(device(1, 0, 5), { updatedAt: 9 })?.from).toBe("server");
  });
});

test.describe("keys and links", () => {
  test("one key for each patient, form and record", () => {
    expect(draftKey({ patientId: "", formType: "patient_new" })).toBe("|patient_new|");
    expect(draftKey({ patientId: "p1", formType: "prescription" })).toBe("p1|prescription|");
    expect(draftKey({ patientId: "p1", formType: "prescription", targetId: "a1" })).toBe("p1|prescription|a1");
  });

  test("Resume opens the right form", () => {
    const href = (formType: server.DraftFormType, targetId?: string) =>
      draftResumeHref({ patientId: formType === "patient_new" ? "" : "p1", formType, targetId });
    expect(href("consultation_new")).toBe("/user/patients/p1/add-record?draft=resume");
    expect(href("consultation_edit", "a1")).toBe("/user/patients/p1/a1/edit-appointment?draft=resume");
    expect(href("prescription")).toBe("/user/patients/p1/add-prescription?draft=resume");
    expect(href("prescription", "a1")).toBe("/user/patients/p1/a1/add-prescription?draft=resume");
    expect(href("lab_order")).toBe("/user/patients/p1/add-exams?draft=resume");
    expect(href("lab_order", "a1")).toBe("/user/patients/p1/a1/add-exams?draft=resume");
    expect(href("recommendation", "a1")).toBe("/user/patients/p1/a1/add-recommendation?draft=resume");
    expect(href("report_new")).toBe("/user/patients/p1/reports/create-report?draft=resume");
    expect(href("report_edit", "r1")).toBe("/user/patients/p1/reports/r1/edit-report?draft=resume");
    expect(href("receipt_new")).toBe("/user/patients/p1/receipts/create-receipt?draft=resume");
    expect(href("receipt_edit", "r9")).toBe("/user/patients/p1/receipts/r9/edit-receipt?draft=resume");
    expect(href("patient_new")).toBe("/user/add-patient?draft=resume");
  });

  test("expires soon: 7 days before the 30-day limit", () => {
    const now = Date.now();
    expect(isExpiringSoon(now - 24 * DAY, now)).toBe(true);
    expect(isExpiringSoon(now - 10 * DAY, now)).toBe(false);
  });
});

test("only a refusal that no retry can change is final", () => {
  expect(isPermanentDraftRefusal(new ConvexError({ code: "DRAFT_PATIENT_NOT_OWNED" }))).toBe(true);
  expect(isPermanentDraftRefusal(new ConvexError({ code: "DRAFT_PATIENT_REQUIRED" }))).toBe(true);
  expect(isPermanentDraftRefusal(new ConvexError({ code: "DRAFT_NOT_AUTHOR" }))).toBe(false);
  expect(isPermanentDraftRefusal(new Error("DRAFT_PATIENT_NOT_OWNED"))).toBe(false);
  expect(isPermanentDraftRefusal(null)).toBe(false);
});
