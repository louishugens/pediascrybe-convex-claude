import { test, expect } from "@playwright/test";
import type { ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { DRAFTS_DB, purgeDraftDevice, readAllDeviceDrafts, setClaimedOwner } from "@/lib/drafts/device-db";
import {
  claimDraftDevice,
  countUnsyncedDrafts,
  discardDraft,
  getLocalDraftRow,
  markLocalDraftDeleted,
  pushAllDrafts,
  pushDraft,
  putLocalDraft,
} from "@/lib/drafts/store";
import { createFakeIndexedDb } from "./fake-indexeddb";

let disk: ReturnType<typeof createFakeIndexedDb>;
let online = true;

type Call = { name: string; args: Record<string, unknown> };
type Answer = (call: Call) => unknown;

/** A server that records what it receives. */
function fakeServer(answer: Answer = ({ name }) => (name === "drafts:save" ? { ok: true } : { deleted: true })) {
  const calls: Call[] = [];
  const convex = {
    mutation: async (ref: Parameters<typeof getFunctionName>[0], args: Record<string, unknown>) => {
      const call = { name: getFunctionName(ref), args };
      calls.push(call);
      return answer(call);
    },
  } as unknown as ConvexReactClient;
  return { convex, calls, names: () => calls.map((c) => c.name) };
}

const refuse = (code: string) =>
  fakeServer(() => {
    throw new ConvexError({ code });
  });

const visit = { patientId: "p1", formType: "consultation_new" as const };
const typed = (text: string, updatedAt = Date.now()) => ({
  payload: JSON.stringify({ v: { motif: text } }),
  patientName: "Marie Test",
  updatedAt,
});

test.beforeAll(() => {
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { get onLine() { return online; } } });
});

test.beforeEach(async () => {
  online = true;
  disk = createFakeIndexedDb();
  (globalThis as { indexedDB?: unknown }).indexedDB = disk;
  await purgeDraftDevice();
  await claimDraftDevice("doc_a");
});

test("nothing typed is readable on the disk", async () => {
  await putLocalDraft(visit, typed("Fièvre depuis hier"));
  const [row] = disk.rows(DRAFTS_DB, "rows") as Array<Record<string, unknown>>;
  expect(Object.keys(row).sort()).toEqual(
    ["ciphertext", "createdAt", "formType", "iv", "key", "patientId", "synced", "updatedAt"]
  );
  const bytes = Buffer.from(row.ciphertext as ArrayBuffer).toString("latin1");
  expect(bytes).not.toContain("motif");
  expect(bytes).not.toContain("Marie");
  const key = (disk.rows(DRAFTS_DB, "keys") as unknown[]).find((v) => typeof v === "object") as CryptoKey;
  expect(key.extractable).toBe(false);
  // The account that owns it reads it back
  expect(await getLocalDraftRow(visit)).toMatchObject({ patientName: "Marie Test", payload: typed("Fièvre depuis hier").payload });
});

test("an autosave is sent once, and again only after a change", async () => {
  const server = fakeServer();
  await putLocalDraft(visit, typed("a", 1_000));
  expect(await countUnsyncedDrafts()).toBe(1);
  expect(await pushDraft(server.convex, "p1|consultation_new|")).toBe("server");
  await pushAllDrafts(server.convex);
  expect(server.names()).toEqual(["drafts:save"]);
  expect(await countUnsyncedDrafts()).toBe(0);
  await putLocalDraft(visit, typed("ab", 2_000));
  await pushAllDrafts(server.convex);
  expect(server.calls[1].args).toMatchObject({ updatedAt: 2_000, createdAt: 1_000 });
});

test("offline the copy stays on the device and goes out later", async () => {
  online = false;
  const server = fakeServer();
  await putLocalDraft(visit, typed("a"));
  expect(await pushDraft(server.convex, "p1|consultation_new|")).toBe("pending");
  expect(server.calls).toEqual([]);
  online = true;
  await pushAllDrafts(server.convex);
  expect(server.names()).toEqual(["drafts:save"]);
});

test("a network error keeps the copy for the next try", async () => {
  await putLocalDraft(visit, typed("a"));
  const down = fakeServer(() => { throw new Error("network"); });
  expect(await pushDraft(down.convex, "p1|consultation_new|")).toBe("pending");
  expect(await countUnsyncedDrafts()).toBe(1);
});

test("a save deletes the copy here and on the server", async () => {
  const server = fakeServer();
  await putLocalDraft(visit, typed("a"));
  await pushAllDrafts(server.convex);
  await markLocalDraftDeleted(visit, "saved");
  expect(await countUnsyncedDrafts()).toBe(0);
  await pushDraft(server.convex, "p1|consultation_new|");
  expect(server.calls[1]).toMatchObject({ name: "drafts:remove", args: { reason: "saved" } });
  expect(disk.rows(DRAFTS_DB, "rows")).toEqual([]);
});

test("a delete made offline is sent when the connection is back", async () => {
  const server = fakeServer();
  await putLocalDraft(visit, typed("a"));
  await pushAllDrafts(server.convex);
  online = false;
  await discardDraft(server.convex, visit);
  expect((await getLocalDraftRow(visit))?.deletedAt).toBeDefined();
  online = true;
  await pushAllDrafts(server.convex);
  expect(server.calls[1]).toMatchObject({ name: "drafts:remove", args: { reason: "discarded" } });
  expect(disk.rows(DRAFTS_DB, "rows")).toEqual([]);
});

test("a delete asked for during a slow send still goes out, after it", async () => {
  let release = () => {};
  const slow = new Promise<void>((resolve) => { release = resolve; });
  const server = fakeServer(({ name }) => (name === "drafts:save" ? slow.then(() => ({ ok: true })) : { deleted: true }));
  await putLocalDraft(visit, typed("a"));
  const save = pushDraft(server.convex, "p1|consultation_new|");
  await expect.poll(() => server.calls.length).toBe(1);
  await markLocalDraftDeleted(visit, "saved");
  const remove = pushDraft(server.convex, "p1|consultation_new|");
  release();
  await Promise.all([save, remove]);
  expect(server.names()).toEqual(["drafts:save", "drafts:remove"]);
  expect(disk.rows(DRAFTS_DB, "rows")).toEqual([]);
});

test("the add-patient form is sent with no patient id", async () => {
  const server = fakeServer();
  await putLocalDraft({ patientId: "", formType: "patient_new" }, typed("a"));
  await pushAllDrafts(server.convex);
  expect(server.calls[0].args.formType).toBe("patient_new");
  expect(server.calls[0].args).not.toHaveProperty("patientId");
});

test.describe("a refusal", () => {
  test("for good: the text stays on this device and is not sent again", async () => {
    await putLocalDraft(visit, typed("a"));
    const first = refuse("DRAFT_PATIENT_NOT_OWNED");
    await pushAllDrafts(first.convex);
    expect(first.calls).toHaveLength(1);
    const next = fakeServer();
    expect(await pushDraft(next.convex, "p1|consultation_new|")).toBe("device");
    expect(next.calls).toEqual([]);
    expect(await getLocalDraftRow(visit)).toMatchObject({ deviceOnly: 1 });
    // A later edit is tried again
    await putLocalDraft(visit, typed("ab"));
    await pushAllDrafts(next.convex);
    expect(next.calls).toHaveLength(1);
  });

  test("for good, of a delete: nothing left to do", async () => {
    await markLocalDraftDeleted(visit, "saved");
    await pushAllDrafts(refuse("DRAFT_PATIENT_NOT_OWNED").convex);
    expect(disk.rows(DRAFTS_DB, "rows")).toEqual([]);
  });

  test("that passes (session not ready): sent again", async () => {
    await putLocalDraft(visit, typed("a"));
    await pushAllDrafts(refuse("DRAFT_NOT_AUTHOR").convex);
    const next = fakeServer();
    await pushAllDrafts(next.convex);
    expect(next.calls).toHaveLength(1);
  });
});

test("a text over the size limit stays on this device", async () => {
  const server = fakeServer();
  await putLocalDraft(visit, typed("x".repeat(200_001)));
  expect(await pushDraft(server.convex, "p1|consultation_new|")).toBe("device");
  expect(server.calls).toEqual([]);
});

test.describe("who owns the device copy", () => {
  test("nothing is read or sent before the account is known", async () => {
    await putLocalDraft(visit, typed("a"));
    setClaimedOwner(null);
    const server = fakeServer();
    await pushAllDrafts(server.convex);
    expect(server.calls).toEqual([]);
    expect(await readAllDeviceDrafts()).toEqual([]);
    expect(await getLocalDraftRow(visit)).toBeNull();
    expect(await putLocalDraft(visit, typed("b"))).toBeNull();
  });

  test("the same doctor finds his work again", async () => {
    await putLocalDraft(visit, typed("a"));
    setClaimedOwner(null);
    await claimDraftDevice("doc_a");
    expect(await getLocalDraftRow(visit)).toMatchObject({ payload: typed("a").payload });
  });

  test("another account: the rows are wiped, never sent", async () => {
    await putLocalDraft(visit, typed("a"));
    setClaimedOwner(null);
    await claimDraftDevice("parent_b");
    const server = fakeServer();
    await pushAllDrafts(server.convex);
    expect(server.calls).toEqual([]);
    expect(disk.rows(DRAFTS_DB, "rows")).toEqual([]);
  });

  test("rows older than 30 days go", async () => {
    await putLocalDraft(visit, typed("a", Date.now() - 31 * 24 * 60 * 60 * 1000));
    setClaimedOwner(null);
    await claimDraftDevice("doc_a");
    expect(disk.rows(DRAFTS_DB, "rows")).toEqual([]);
  });

  test("sign-out deletes the database", async () => {
    await putLocalDraft(visit, typed("a"));
    await purgeDraftDevice();
    expect(disk.has(DRAFTS_DB)).toBe(false);
  });
});

test("without IndexedDB the server copy carries the work alone", async () => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
  expect(await putLocalDraft(visit, typed("a"))).toBeNull();
  const server = fakeServer();
  const row = { key: "p1|consultation_new|", ...visit, payload: "{}", createdAt: 1, updatedAt: 1, synced: 0 as const };
  expect(await pushDraft(server.convex, row.key, row)).toBe("server");
  expect(server.names()).toEqual(["drafts:save"]);
});
