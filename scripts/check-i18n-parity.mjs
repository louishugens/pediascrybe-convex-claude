#!/usr/bin/env node
// i18n parity check: every key in messages/en/*.json must exist in
// messages/fr/*.json and the reverse, with the same {placeholders} and the
// same <tags>. Also checks that both locales have the same namespace files.
//
// Run: npm run i18n:check   (or: node scripts/check-i18n-parity.mjs)
// Exit code 1 on any mismatch.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "messages");
const BASE = "en";
const OTHERS = ["fr"];

function flatten(obj, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, path, out);
    } else {
      out.set(path, value);
    }
  }
  return out;
}

// Top-level ICU argument names ({name}, {count, plural, ...}) and rich tags.
function tokens(message) {
  if (typeof message !== "string") return "";
  const args = new Set();
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    const ch = message[i];
    if (ch === "{") {
      if (depth === 0) {
        const match = /^\{\s*([A-Za-z0-9_]+)/.exec(message.slice(i));
        if (match) args.add(`{${match[1]}}`);
      }
      depth++;
    } else if (ch === "}") {
      depth = Math.max(0, depth - 1);
    }
  }
  for (const match of message.matchAll(/<\/?([A-Za-z0-9_]+)>/g)) {
    args.add(`<${match[1]}>`);
  }
  return [...args].sort().join(" ");
}

function load(locale, file) {
  const path = join(root, locale, file);
  try {
    return flatten(JSON.parse(readFileSync(path, "utf8")));
  } catch (error) {
    problems.push(`${locale}/${file}: cannot parse (${error.message})`);
    return new Map();
  }
}

const problems = [];
const jsonFiles = (locale) =>
  readdirSync(join(root, locale)).filter((f) => f.endsWith(".json")).sort();

const baseFiles = jsonFiles(BASE);
let keyCount = 0;

for (const locale of OTHERS) {
  const files = jsonFiles(locale);
  for (const f of baseFiles.filter((f) => !files.includes(f))) {
    problems.push(`${locale}: missing namespace file ${f}`);
  }
  for (const f of files.filter((f) => !baseFiles.includes(f))) {
    problems.push(`${locale}: extra namespace file ${f} (not in ${BASE})`);
  }

  for (const file of baseFiles.filter((f) => files.includes(f))) {
    const base = load(BASE, file);
    const other = load(locale, file);
    keyCount += base.size;
    for (const [key, value] of base) {
      if (!other.has(key)) {
        problems.push(`${locale}/${file}: missing key ${key}`);
        continue;
      }
      const otherValue = other.get(key);
      if (typeof otherValue !== "string" || otherValue.trim() === "") {
        problems.push(`${locale}/${file}: empty value for ${key}`);
      }
      if (tokens(value) !== tokens(otherValue)) {
        problems.push(
          `${locale}/${file}: ${key} placeholders differ (${BASE}: "${tokens(value)}", ${locale}: "${tokens(otherValue)}")`
        );
      }
    }
    for (const key of other.keys()) {
      if (!base.has(key)) problems.push(`${locale}/${file}: extra key ${key} (not in ${BASE})`);
    }
  }
}

if (problems.length) {
  console.error(`i18n parity: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(
  `i18n parity OK: ${baseFiles.length} namespaces, ${keyCount} keys, locales ${[BASE, ...OTHERS].join(", ")}`
);
