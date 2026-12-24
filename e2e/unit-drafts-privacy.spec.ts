import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Unfinished work is not part of the medical record. It never reaches the
// portal, an AI model, search, print or an export: no code there may read it.
const root = path.resolve(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "_generated" || entry.name === "node_modules" ? [] : files(file);
    return /\.(ts|tsx|js|jsx)$/.test(entry.name) ? [file] : [];
  });
}
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

test("only convex/drafts.ts reads or writes the table", () => {
  const users = files("convex").filter((file) => /(query|insert)\(\s*["']drafts["']/.test(read(file)));
  expect(users).toEqual([path.join("convex", "drafts.ts")]);
});

test("the other Convex modules use the delete hooks only", () => {
  let importers = 0;
  for (const file of files("convex")) {
    const names = read(file).match(/import\s*\{([^}]*)\}\s*from\s*["'][./]*\/drafts["']/)?.[1];
    if (!names) continue;
    importers += 1;
    for (const name of names.split(",").map((n) => n.trim()).filter(Boolean)) {
      expect(["clearDraftOnSave", "deleteDraftsForPatient"], file).toContain(name);
    }
    expect(read(file), file).not.toMatch(/(api|internal)\.drafts\.(list|get|listForPatient)/);
  }
  expect(importers).toBeGreaterThanOrEqual(5);
});

test("no AI, portal, print, chart, search or chat code uses it", () => {
  const restricted = [...files("app"), ...files("components"), ...files("lib")].filter(
    (file) =>
      /^app\/(api|portal)\//.test(file) ||
      /^components\/(portal|ai-elements|whatsapp|telehealth)\//.test(file) ||
      /(print|search|chat|chart)/i.test(file)
  );
  expect(restricted.length).toBeGreaterThan(50);
  const users = restricted.filter((file) => /(lib\/drafts|components\/drafts|api\.drafts|convex\/drafts)/.test(read(file)));
  // The portal layout only tells the device copy which account is signed in,
  // so that a parent's session wipes a doctor's rows.
  expect(users).toEqual(["app/portal/(dashboard)/layout.tsx"]);
  expect(read(users[0]).match(/import .*drafts.*/g)).toEqual([
    'import { DraftDeviceClaim } from "@/components/drafts/drafts-sync"',
  ]);
});

test("sign-out sends the work before it wipes the device", () => {
  const source = read("hooks/use-sign-out.tsx");
  const signOut = source.slice(source.indexOf("const signOut = "));
  expect(signOut.indexOf("pushAllDrafts(")).toBeGreaterThan(-1);
  expect(signOut.indexOf("finish()")).toBeGreaterThan(signOut.indexOf("pushAllDrafts("));
  // The wipe is in finish() only
  expect(source.match(/purgeDraftDevice\(/g)).toHaveLength(1);
  expect(source.indexOf("purgeDraftDevice(")).toBeLessThan(source.indexOf("const signOut = "));
});
