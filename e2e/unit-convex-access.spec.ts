import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

// Anyone on the internet can call an exported Convex query, mutation or action.
// This scan fails when one of them never asks who the caller is. It proves that
// a check is present, not that it is the right one: unit-backend-access.spec.ts
// and the review of the change cover that.

/** Open on purpose: no personal data, and nothing that lists people. */
const PUBLIC_BY_DESIGN: Record<string, string> = {
  "charts.getAll": "WHO/CDC growth curves, kept on the device for offline use",
  "charts.getReferenceData": "WHO/CDC growth curves",
  "charts.getChartReference": "WHO/CDC growth curves",
  "vaccines.listReferences": "standard vaccine schedule",
  "vaccines.getReferenceVaccines": "standard vaccine schedule (alias)",
  "vaccines.getVaccineReferences": "standard vaccine schedule (alias)",
  "stripe.getSubscriptionTiers": "plan names and prices of the public pricing page",
  "stripe.getTierByName": "one plan of the public pricing page",
  "invitations.validateInvitation": "runs before sign-in; the random token of the email is the proof",
  "auth.getAuthUser": "Better Auth library: the caller's own user, or an error",
};

/** Exports made by a library call: known not to be public functions. */
const NOT_PUBLIC_FUNCTIONS = ["auth.onCreate", "auth.onUpdate", "auth.onDelete"];

const HTTP_ROUTES: Record<string, string> = {
  "POST /livekit/webhook": "signature checked by the LiveKit SDK",
  "POST /whatsapp/webhook": "Kapso signature, see verifyWebhookSignature",
  "GET /whatsapp/webhook": "Meta handshake, compares the verify token",
  "GET /api/pricing": "public prices",
  "OPTIONS /api/pricing": "CORS",
};

const ROOT = path.join(process.cwd(), "convex");
const BUILDERS = ["query", "mutation", "action"];

function convexFiles(dir = ROOT): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    // betterAuth is a component: only this backend can call it
    if (entry.isDirectory()) return ["_generated", "betterAuth"].includes(entry.name) ? [] : convexFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const parse = (name: string, text: string) =>
  ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

/** Names called inside a node: `f(...)` and the last part of `a.b.f(...)`. */
function callsIn(node: ts.Node): Set<string> {
  const names = new Set<string>();
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      if (ts.isIdentifier(n.expression)) names.add(n.expression.text);
      if (ts.isPropertyAccessExpression(n.expression)) names.add(`.${n.expression.name.text}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return names;
}

/** Functions of a file that ask for the caller's identity, directly or through each other. */
function checkingFunctions(file: ts.SourceFile, imported: Set<string>): Set<string> {
  const calls = new Map<string, Set<string>>();
  for (const s of file.statements) {
    if (ts.isFunctionDeclaration(s) && s.name) calls.set(s.name.text, callsIn(s));
  }
  const checking = new Set(imported);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [name, called] of calls) {
      if (!checking.has(name) && asksIdentity(called, checking)) {
        checking.add(name);
        grew = true;
      }
    }
  }
  return checking;
}

const asksIdentity = (called: Set<string>, checking: Set<string>) =>
  called.has(".getUserIdentity") || called.has(".getAuthUser") || [...called].some((name) => checking.has(name));

/** Exported functions anyone can call, and whether each one asks for the identity. */
function publicFunctions(module: string, text: string, helpers: Set<string>) {
  const file = parse(`${module}.tsx`, text);
  const checking = checkingFunctions(file, helpers);
  const builders = new Set<string>();
  for (const s of file.statements) {
    if (!ts.isImportDeclaration(s) || !s.importClause?.namedBindings) continue;
    if (!/_generated\/server$/.test((s.moduleSpecifier as ts.StringLiteral).text)) continue;
    if (!ts.isNamedImports(s.importClause.namedBindings)) throw new Error(`${module}: import the builders by name`);
    for (const e of s.importClause.namedBindings.elements) {
      if (BUILDERS.includes((e.propertyName ?? e.name).text)) builders.add(e.name.text);
    }
  }

  const found = new Map<string, boolean>();
  const local = new Map<string, boolean>();
  for (const s of file.statements) {
    if (ts.isExportDeclaration(s) && !s.isTypeOnly) throw new Error(`${module}: use "export const" so this scan sees it`);
    if (ts.isExportAssignment(s) && ts.isCallExpression(s.expression) && builders.has(s.expression.expression.getText())) {
      found.set(`${module}.default`, asksIdentity(callsIn(s), checking));
    }
    if (!ts.isVariableStatement(s)) continue;
    const exported = s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false;
    for (const d of s.declarationList.declarations) {
      if (ts.isObjectBindingPattern(d.name)) {
        // export const { a, b } = library(): nothing to read, must be listed above
        if (exported) for (const e of d.name.elements) found.set(`${module}.${e.name.getText()}`, false);
        continue;
      }
      const name = d.name.getText();
      if (!d.initializer) continue;
      let checked: boolean | undefined;
      if (ts.isCallExpression(d.initializer) && builders.has(d.initializer.expression.getText())) {
        checked = asksIdentity(callsIn(d.initializer), checking);
      } else if (ts.isIdentifier(d.initializer)) {
        checked = local.get(d.initializer.text); // alias
      }
      if (checked === undefined) continue;
      local.set(name, checked);
      if (exported) found.set(`${module}.${name}`, checked);
    }
  }
  return found;
}

function scan() {
  const helpers = checkingFunctions(parse("authHelpers.ts", fs.readFileSync(path.join(ROOT, "authHelpers.ts"), "utf8")), new Set());
  const all = new Map<string, boolean>();
  for (const file of convexFiles()) {
    const moduleName = path.relative(ROOT, file).replace(/\.tsx?$/, "");
    for (const [name, checked] of publicFunctions(moduleName, fs.readFileSync(file, "utf8"), helpers)) all.set(name, checked);
  }
  return { all, helpers };
}

test.describe("every public Convex function asks who the caller is", () => {
  test("or is on the list of functions that are open on purpose", () => {
    const { all } = scan();
    expect(all.size).toBeGreaterThan(100);
    const open = [...all].filter(([name, checked]) => !checked && !NOT_PUBLIC_FUNCTIONS.includes(name)).map(([name]) => name);
    expect(open.sort()).toEqual(Object.keys(PUBLIC_BY_DESIGN).sort());
  });

  test("the scan sees an open function, an alias of it, and a comment that is not a check", () => {
    const { helpers } = scan();
    const found = publicFunctions("sample", `
      import { query, mutation as write, internalQuery } from "./_generated/server";
      async function who(ctx) { return await getAuthenticatedDoctor(ctx); }
      export const open = query({ handler: async (ctx) => /* getUserIdentity() */ ctx.db.query("patients").collect() });
      export const alias = open;
      export const renamed = write({ handler: async () => null });
      export const guarded = query({ handler: async (ctx) => { await who(ctx); } });
      export const hidden = internalQuery({ handler: async () => null });
    `, helpers);
    expect(Object.fromEntries(found)).toEqual({
      "sample.open": false, "sample.alias": false, "sample.renamed": false, "sample.guarded": true,
    });
  });

  test("one-off scripts, imports and seeds are not public", () => {
    const modules = new Set([...scan().all.keys()].map((name) => name.split(".")[0]));
    for (const name of ["ai", "migration", "seed", "reparentPatients", "cleanupDuplicateDoctors", "migrateEmbeddedClinical", "resetPricing"]) {
      expect(modules).not.toContain(name);
    }
  });

  test("a new HTTP route is added here with its protection", () => {
    const text = fs.readFileSync(path.join(ROOT, "http.ts"), "utf8");
    const routes = [...text.matchAll(/path: "([^"]+)",\s*method: "([A-Z]+)"/g)].map((m) => `${m[2]} ${m[1]}`);
    expect(text.match(/http\.route\(/g)).toHaveLength(routes.length);
    expect(routes.sort()).toEqual(Object.keys(HTTP_ROUTES).sort());
  });
});
