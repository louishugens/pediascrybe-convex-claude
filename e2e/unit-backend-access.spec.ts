import { test, expect } from "@playwright/test";
import * as appointments from "@/convex/appointments";
import * as charts from "@/convex/charts";
import * as doctors from "@/convex/doctors";
import * as invitations from "@/convex/invitations";
import * as portalAi from "@/convex/portalAi";
import * as telehealthAvailability from "@/convex/telehealthAvailability";
import * as usage from "@/convex/usage";
import * as whatsappData from "@/convex/whatsappData";
import { verifyWebhookSignature } from "@/convex/whatsappClient";
import { call, createBackend } from "./convex-memory";

// Two practices. "doc" and "mother" (parent of Marie) are in the first one,
// "other" and "father" (parent of Paul) in the second one.
function setup() {
  const backend = createBackend();
  const { insert } = backend;
  for (const [user, role] of [["doc", "doctor"], ["other", "doctor"], ["mother", "patient"], ["father", "patient"], ["newParent", "patient"]]) {
    insert("appUsers", { authUserId: user, role, email: `${user}@example.com` });
  }
  const doctor = insert("doctors", { authUserId: "doc", firstname: "Rose", lastname: "Doc", email: "doc@example.com" });
  const otherDoctor = insert("doctors", { authUserId: "other", firstname: "Jean", lastname: "Other" });
  const marie = insert("patients", { doctorId: doctor, firstname: "Marie", lastname: "One" });
  const paul = insert("patients", { doctorId: otherDoctor, firstname: "Paul", lastname: "Two" });
  insert("patientAccounts", { authUserId: "mother", patientId: marie });
  insert("patientAccounts", { authUserId: "father", patientId: paul });
  const paulVisit = insert("appointments", { doctorId: otherDoctor, patientId: paul, startDate: 1, motif: "Secret" });
  return {
    ...backend, doctor, otherDoctor, marie, paul, paulVisit,
    doc: backend.as("doc"), other: backend.as("other"), mother: backend.as("mother"),
    father: backend.as("father"), newParent: backend.as("newParent"), anonymous: backend.as(null),
  };
}

test("growth chart data: the patient's own doctor only", async () => {
  const s = setup();
  const args = { patientId: s.marie, chartType: "wfa" };
  expect((await call(charts.getPatientChartData, s.doc, args)).patient.firstname).toBe("Marie");
  for (const ctx of [s.other, s.mother, s.anonymous]) {
    await expect(call(charts.getPatientChartData, ctx, args)).rejects.toThrow();
  }
  // The page shows "patient not found" for null
  expect(await call(charts.getPatientChartData, s.doc, { patientId: "gone", chartType: "wfa" })).toBeNull();
});

test("doctor profile: the doctor's own only", async () => {
  const s = setup();
  expect((await call(doctors.getDoctorByAuthUserId, s.doc, { authUserId: "doc" }))._id).toBe(s.doctor);
  expect(await call(doctors.getDoctorByAuthUserId, s.mother, { authUserId: "doc" })).toBeNull();
  await expect(call(doctors.getDoctorByAuthUserId, s.anonymous, { authUserId: "doc" })).rejects.toThrow("Not authenticated");
});

test("free slots: the parents of that doctor's patients, and the doctor", async () => {
  const s = setup();
  s.insert("telehealthAvailability", { doctorId: s.doctor, dayOfWeek: 1, startTime: "09:00", endTime: "10:00", slotDurationMinutes: 30, isActive: true });
  const month = { doctorId: s.doctor, year: 2026, month: 3 };
  const day = { doctorId: s.doctor, date: "2026-03-16" };
  for (const ctx of [s.mother, s.doc]) {
    expect((await call(telehealthAvailability.getAvailableDates, ctx, month)).length).toBeGreaterThan(3);
    await call(telehealthAvailability.getAvailableSlots, ctx, day);
  }
  for (const ctx of [s.father, s.other, s.anonymous]) {
    await expect(call(telehealthAvailability.getAvailableDates, ctx, month)).rejects.toThrow();
    await expect(call(telehealthAvailability.getAvailableSlots, ctx, day)).rejects.toThrow();
  }
});

test("AI explanations: never the text written for another child, even with the same hash", async () => {
  const s = setup();
  s.insert("aiExplanations", { type: "medication", contextHash: "h", patientId: s.paul, explanation: "for Paul" });
  expect(await call(portalAi.getExplanation, s.mother, { contextHash: "h" })).toBeNull();
  expect(await call(portalAi.getCachedExplanation, s.mother, { contextHash: "h", patientId: s.marie })).toBeNull();
  s.insert("aiExplanations", { type: "medication", contextHash: "h", patientId: s.marie, explanation: "for Marie" });
  expect((await call(portalAi.getExplanation, s.mother, { contextHash: "h" })).explanation).toBe("for Marie");
  expect((await call(portalAi.getExplanation, s.father, { contextHash: "h" })).explanation).toBe("for Paul");
  expect(await call(portalAi.getExplanation, s.anonymous, { contextHash: "h" })).toBeNull();
});

test("clinical AI: doctors only", async () => {
  const s = setup();
  expect(await call(usage.deductAICredits, s.doc, { feature: "report" })).toMatchObject({ success: true });
  await expect(call(usage.deductAICredits, s.mother, { feature: "report" })).rejects.toThrow("Not authorized");
  await expect(call(usage.deductAICredits, s.anonymous, { feature: "report" })).rejects.toThrow("Not authenticated");
});

test("invitation: a parent with no linked child yet accepts it; another account cannot", async () => {
  const s = setup();
  const invitation = s.insert("patientInvitations", {
    doctorId: s.doctor, patientId: s.marie, email: "newParent@example.com", token: "tok", status: "pending", expiresAt: Date.now() + 60_000,
  });
  // Before sign-in, the join page gets what it shows and no ids
  expect(await call(invitations.validateInvitation, s.anonymous, { token: "tok" })).toEqual({
    valid: true, invitation: { email: "newParent@example.com", patientName: "Marie One", doctorName: "Rose Doc" },
  });
  expect(await call(invitations.validateInvitation, s.anonymous, { token: "" })).toMatchObject({ valid: false });
  // Neither the child's other parent nor the badge query sees the token
  const listed = await call(invitations.listByPatient, s.mother, { patientId: s.marie });
  expect(listed).toHaveLength(1);
  expect(listed[0]).toMatchObject({ _id: invitation, status: "pending" });
  expect(listed[0]).not.toHaveProperty("token");

  await expect(call(invitations.acceptInvitation, s.father, { token: "tok" })).rejects.toThrow("different email");
  // An identity with no email at all is refused, not let through
  await expect(call(invitations.acceptInvitation, s.as("stranger"), { token: "tok" })).rejects.toThrow("different email");
  expect(await call(invitations.acceptInvitation, s.newParent, { token: "tok" })).toMatchObject({ success: true, patientId: s.marie });
});

test("a visit, a renewal or a lab result never lands in another practice's chart", async () => {
  const s = setup();
  await call(appointments.create, s.doc, { doctorId: s.doctor, patientId: s.marie });
  await expect(call(appointments.create, s.doc, { doctorId: s.doctor, patientId: s.paul })).rejects.toThrow("Not authorized");

  const rx = s.insert("prescriptions", { doctorId: s.doctor, patientId: s.marie, drug: "A", count: 1, unit: "b", posology: "c" });
  await call(appointments.renewPrescription, s.doc, { sourcePrescriptionId: rx });
  await expect(
    call(appointments.renewPrescription, s.doc, { sourcePrescriptionId: rx, appointmentId: s.paulVisit })
  ).rejects.toThrow("Not authorized");
  await expect(
    call(appointments.commitLabResultsBatch, s.doc, { items: [{ examName: "TSH", patientId: s.marie, appointmentId: s.paulVisit, value: "1" }] })
  ).rejects.toThrow("Not authorized");
});

test("WhatsApp: a proposed visit for another doctor's patient is refused", async () => {
  const s = setup();
  const propose = (patientId: string) =>
    s.insert("whatsappPendingActions", {
      doctorId: s.doctor, status: "pending", action: "createAppointment", expiresAt: Date.now() + 60_000,
      proposedData: JSON.stringify({ patientId, startDate: 1 }),
    });
  expect(await call(whatsappData.executeWriteAction, s.anonymous, { actionId: propose(s.marie), doctorId: s.doctor })).toMatchObject({ success: true });
  await expect(
    call(whatsappData.executeWriteAction, s.anonymous, { actionId: propose(s.paul), doctorId: s.doctor })
  ).rejects.toThrow("Patient not found");
});

test("WhatsApp webhook: unsigned calls are refused once the strict setting is on", () => {
  const before = { secret: process.env.KAPSO_WEBHOOK_SECRET, strict: process.env.KAPSO_REQUIRE_SIGNATURE };
  try {
    process.env.KAPSO_WEBHOOK_SECRET = "s";
    delete process.env.KAPSO_REQUIRE_SIGNATURE;
    expect(verifyWebhookSignature("{}", null)).toBe(true); // today's behaviour
    process.env.KAPSO_REQUIRE_SIGNATURE = "1";
    expect(verifyWebhookSignature("{}", null)).toBe(false);
    expect(verifyWebhookSignature("{}", `sha256=${"0".repeat(64)}`)).toBe(false);
    delete process.env.KAPSO_WEBHOOK_SECRET;
    expect(verifyWebhookSignature("{}", "sha256=00")).toBe(false);
  } finally {
    for (const [key, value] of [["KAPSO_WEBHOOK_SECRET", before.secret], ["KAPSO_REQUIRE_SIGNATURE", before.strict]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
