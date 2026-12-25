// One JSON file per namespace. Extraction agents each own one namespace
// file, so parallel work never edits the same JSON. Register new
// namespaces here and in messages/fr/index.ts (orchestrator only).
import common from "./common.json";
import shell from "./shell.json";
import dashboard from "./dashboard.json";
import patients from "./patients.json";
import appointments from "./appointments.json";
import prescriptions from "./prescriptions.json";
import labs from "./labs.json";
import vaccines from "./vaccines.json";
import charts from "./charts.json";
import reports from "./reports.json";
import billing from "./billing.json";
import profile from "./profile.json";
import settings from "./settings.json";
import scrybegpt from "./scrybegpt.json";
import telehealth from "./telehealth.json";
import drafts from "./drafts.json";
import portal from "./portal.json";
import offline from "./offline.json";
import auth from "./auth.json";
import marketing from "./marketing.json";
import print from "./print.json";
import admin from "./admin.json";

// French mirrors messages/en key for key (scripts/check-i18n-parity.mjs).
const messages = {
  common,
  shell,
  dashboard,
  patients,
  appointments,
  prescriptions,
  labs,
  vaccines,
  charts,
  reports,
  billing,
  profile,
  settings,
  scrybegpt,
  telehealth,
  drafts,
  portal,
  offline,
  auth,
  marketing,
  print,
  admin,
};

export default messages;
