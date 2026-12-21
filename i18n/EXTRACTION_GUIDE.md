# i18n extraction guide (next-intl, English + French)

You move hardcoded English UI text into next-intl message files. Several agents work at the same time. Follow these rules exactly.

## 1. Architecture (already in place, do not change)

- Library: `next-intl` 4.13, cookie-based locale, no locale in the URL.
- Locales: `en` (default) and `fr`. Config: `lib/i18n/config.ts`.
- Locale order: cookie `NEXT_LOCALE` (set by the language switcher), then the `Accept-Language` header (`fr*` gives `fr`, anything else gives `en`). See `i18n/request.ts`.
- Messages: `messages/<locale>/<namespace>.json`, collected by `messages/<locale>/index.ts`, loaded by `messages/index.ts` (French falls back to English per key).
- Types: `i18n/types.d.ts` types every `t("key")` call against `messages/en`. A wrong key fails `npx tsc --noEmit`.
- Root layout: `app/layout.tsx` wraps the app in `<Suspense>` + `IntlShell` (`NextIntlClientProvider`). `cacheComponents` is on, so request data (cookies, headers) must stay under that boundary. `<html lang>` is set before first paint by an inline script and kept in sync by `components/locale/lang-sync.tsx`.
- Language switcher: `components/locale/locale-switcher.tsx`. It is in the doctor header (`app/user/layout.tsx`), the parent portal header (`app/portal/(dashboard)/layout.tsx`), the public header (`components/siteHeader.tsx`) and the public mobile menu (`components/mobileNav.tsx`).
- Formatting helpers: `lib/i18n/format.ts` and `hooks/use-locale-format.ts` (see section 6).

Reference conversions (read one before you start):
- Hook with toasts: `lib/offline/hooks/useOfflineMutation.ts`.
- Client form with zod messages: `components/add-appointment.tsx`, `components/edit-appointment.tsx`, `components/appointment-form-schema.ts`.
- Server component: `app/user/patients/[patientId]/(withLayout)/[appointmentId]/edit-appointment/page.tsx`.
- Rich text with a link: `app/user/error.tsx` (`t.rich`).
- Dynamic labels and dates: `components/breadcrumb-nav.tsx`.

## 2. Ownership rules (critical for parallel work)

- You get a list of files and ONE namespace (sometimes two). You write only to `messages/en/<namespace>.json` of that namespace and to your assigned source files.
- `messages/fr/**` and `i18n/TRANSLATION_GUIDE.md` belong to the translator agent. Do not edit them. A French key that does not exist yet shows the English text at runtime and does not fail type-checking (`messages/index.ts` merges French over English).
- Never edit `messages/*/common.json` or `messages/*/shell.json`. Read them and use their keys. If you need a new shared word, put it in your own namespace and list it in your report; the orchestrator may promote it to `common` later.
- Never edit `messages/*/index.ts`, `messages/index.ts`, `i18n/*`, `lib/i18n/*`, `app/layout.tsx`, `components/locale/*`. Every namespace file already exists (empty `{}`) and is registered.
- Keep keys that are already in your namespace file. Merge, do not overwrite.
- Do not change the meaning or name of an existing English key: the translator may already have translated it. Add a new key instead, and list it in your report.
- A component used in two areas belongs to the namespace of the directory map below. Do not translate a file that another agent owns; report it instead.

## 3. Namespace map and work list

`common` and `shell` are owner-only (done in phase 1). File counts come from `scripts/i18n-worklist.py` (run `python3 scripts/i18n-worklist.py . <namespace>` to list the files of one namespace with a rough count of text lines per file). "Files with text" excludes files that show no user text. "Text lines" is a rough regex count, use it only to size the work.

| Namespace | Directories and files | Files | Files with text | Text lines (rough) |
|---|---|---|---|---|
| `common` | shared words (Save, Cancel, Yes/No, Loading, language) | owner only | - | done |
| `shell` | `app/user/layout.tsx`, `components/app-sidebar.tsx`, `nav-main.tsx`, `nav-user.tsx`, `breadcrumb-nav.tsx`, `doctor-role-guard.tsx`, `auth-check.tsx`, `components/ui/sidebar.tsx`, all `error.tsx`, `components/locale/*` | 14 | - | done (left in English: `sidenav.tsx` is unused, `app/user/test-error` is a developer page) |
| `appointments` | visit records: `app/user/patients/[patientId]/(withLayout)/[appointmentId]/**` (detail, upload-file, add-recommendation, print-appointment), `add-record/`, `components/add-appointment.tsx` (done), `edit-appointment.tsx` (done), `addAppointment.jsx`, `appointment.tsx`, `appointmentList.tsx`, `appointmentPageComponent.tsx`, `appointments.jsx`, `addRecommendation.tsx`, `printAppointment.tsx`, `uploadedFile.tsx`, `fileUpload.tsx`, `components/patient/{record-list-wrapper,delete-appointment-button,active-clinical-card}.tsx` | 24 | 16 | 198 |
| `patients` | `app/user/patients/(list)`, `app/user/patients/[patientId]/(withLayout)/(overview)`, `edit-patient`, `layout.tsx`, `app/user/add-patient`, `components/patientList.tsx`, `editPatient.tsx`, `patientPage.jsx`, `search.tsx`, `components/patient/*` (except the vaccine, chart, scrybe and record files listed in other rows) | 16 | 13 | 132 |
| `prescriptions` | `.../prescriptions/`, `add-prescription/` (both levels), `print-prescription/`, `components/addPrescriptions.tsx` | 5 | 5 | 31 |
| `labs` | `app/user/labs`, `.../labs/`, `add-exams/` (both levels), `print-exams/`, `components/addExams.tsx`, `components/lab/*` | 10 | 10 | 93 |
| `vaccines` | `.../vaccines/**`, `app/user/profile/add-vaccines`, `components/addVaccineForm.tsx`, `editVaccinationRecordForm.tsx`, `vaccineRecord*.tsx`, `vaccineRecordsTable.tsx`, `printVaccines.tsx`, `updateDoctorVaccines.tsx`, `deleteVaccinComponent.tsx`, `components/patient/vaccin*.tsx`, `vaccine-*.tsx` | 18 | 14 | 125 |
| `charts` | `.../charts/**` (growth curves and their print pages), `components/chart*.tsx`, `chartsNav.tsx`, `chartShad.tsx`, `chartPrint*.tsx`, `printCharts*.tsx`, `components/patient/chart-*.tsx` | 29 | 21 | 95 |
| `reports` | `.../reports/**`, `components/createReport.tsx`, `editReport.tsx`, `reportItem.tsx`, `reportList.tsx`, `printReport.tsx`, `editor.tsx` | 10 | 9 | 64 |
| `billing` | `.../receipts/**`, `app/user/transactions`, `app/user/pricing`, `components/receipt*.tsx`, `printReceipt.tsx`, `editReceipt.tsx`, `addServiceForm.tsx`, `editServiceForm.tsx`, `deleteServiceComponent.tsx`, `subscription-*.tsx`, `upgrade-modal.tsx`, `components/billing/*`, `hooks/use-subscription-guard.tsx` | 23 | 21 | 213 |
| `dashboard` | `app/user/page.tsx`, `components/dashboard/**` (all charts and stat cards), `stats.jsx`, `GenderDistributionChart.tsx` | 22 | 17 | 57 |
| `profile` | `app/user/profile`, `app/user/edit-profile`, `app/user/logo-lab`, `components/editDoctor.tsx`, `addProfileDocument.tsx`, `doctor.jsx` | 6 | 3 | 78 |
| `settings` | `app/user/settings/**` (subscription, whatsapp), `components/whatsapp/*` | 5 | 5 | 74 |
| `scrybegpt` | `app/user/scrybegpt`, `app/user/patients/[patientId]/scrybegpt`, `components/chat-component*.tsx`, `chat-growth-chart.tsx`, `components/ai-elements/*`, `components/patient/scrybe-input.tsx` | 9 | 7 | 25 |
| `telehealth` | `app/user/telehealth/**`, `components/telehealth/*` (shared with the portal: keep them here) | 12 | 12 | 63 |
| `portal` | `app/portal/**` (including portal telehealth pages, join, signup), `components/portal/*` | 38 | 32 | 200 |
| `offline` | `components/offline/*`, `components/pwa/*` | 17 | 15 | 81 |
| `auth` | `app/(public)/page.tsx` (doctor login), `app/(public)/_page.tsx`, `app/(public)/signup/**`, `app/(public)/reset/**` | 6 | 4 | 74 |
| `marketing` | other `app/(public)/**` (contact, pricing, terms, logo-lab, layout), `components/siteHeader.tsx` (done), `mobileNav.tsx` (done), `mainNav.tsx`, `HeroSection.tsx`, `FeaturesSection.tsx`, `HowItWorksSection.tsx`, `CTASection.tsx`, `Footer.tsx`, `greeter.tsx`, `brand/*` | 18 | 13 | 208 |
| `print` | shared print chrome: `components/print.tsx`, `printHeader.tsx`, `printHeaderVax.tsx`, `preview.tsx` | 4 | 3 | 9 |

Not in scope for agents (no text, or not UI): `components/ui/*` (shadcn primitives: owner; sidebar, sheet and dialog are done, `spinner.tsx` still has the default `aria-label="Loading"`, so pass `aria-label={tCommon("loading")}` when you use it), `components/skeletons/*`, every `loading.tsx` (skeletons only), `app/api/**`, `app/workflows/**`, `app/sw.ts`, `app/serwist/**`.

Total: 458 ts/tsx/js/jsx files under `app/` and `components/`. About 220 of them (in the namespaces above) hold user-visible text.

Unused components (no import found, last checked with a script on this commit). Do not translate them; ask the owner if they can be deleted: `Footer`, `addAppointment.jsx`, `addProfileDocument`, `appointment.tsx`, `appointmentList`, `appointmentListSkeleton`, `appointments.jsx`, `billing/credit-balance-widget`, `chart.jsx`, `chart1`, `chart2`, `chartPrint.jsx`, `chartPrint2`, `printCharts2`, `chat-component1`, `component-example`, `example`, `dashboard/stats/recentPatientStat`, `doctor.jsx`, `offline/SyncConflictDialog`, `offline/SyncQueuePanel`, `patient/active-clinical-card`, `patient/demographicData`, `patientPage.jsx`, `placeholder.jsx`, `portal/lab-exam-print-view`, `portal/notification-bell`, `portal/prescription-print-view`, `sidenav`, `stats.jsx`.

Suggested parallel batches (no shared JSON file inside a batch):
1. `patients`, `appointments` (rest), `vaccines`, `billing`
2. `charts`, `labs`, `prescriptions`, `reports`
3. `portal`, `telehealth`, `offline`, `profile` + `settings`
4. `scrybegpt`, `dashboard`, `auth` + `marketing` + `print`

## 4. Patterns

Client component (`"use client"`, most files):
```tsx
import { useTranslations } from "next-intl";

const t = useTranslations("patients");        // your namespace
const tCommon = useTranslations("common");     // shared words
<h1>{t("list.title")}</h1>
<Button>{tCommon("save")}</Button>
```

Server component (no `"use client"`):
```tsx
import { getTranslations } from "next-intl/server";

const t = await getTranslations("patients");
```
Server components that call `getTranslations` read request data. They are already inside the root `<Suspense>`, so they work. Do not add `export const dynamic` or other route segment config (it conflicts with `cacheComponents`). Do not call `getTranslations` inside a `"use cache"` function.

Variables (ICU):
```json
{ "greeting": "Hello {name}", "count": "{count, plural, =0 {No patients} one {# patient} other {# patients}}" }
```
```tsx
t("greeting", { name: patient.firstname });
t("count", { count: patients.length });
```
Never build a sentence by string concatenation (`"Hello " + name`). Word order changes in French.

Rich text (links, bold):
```tsx
t.rich("support", { link: (chunks) => <a href="mailto:...">{chunks}</a> })
```

zod schemas with messages: move the schema into a factory and build it in the component (see `components/appointment-form-schema.ts`):
```tsx
const formSchema = useMemo(() => makeSchema((key) => t(`validation.${key}`)), [t]);
```

Arrays of options or nav items at module scope: keep the stored `value` and a `labelKey`, translate at render:
```tsx
const OPTIONS = [{ value: "Yes", labelKey: "yes" }, { value: "No", labelKey: "no" }] as const;
<SelectItem value={o.value}>{tCommon(o.labelKey)}</SelectItem>
```

Dynamic keys must stay typed. Cast to a template literal type of the real keys (see `segmentLabel` in `components/breadcrumb-nav.tsx`) or use `t.has(...)` before a lookup.

## 5. What to translate, and what NOT to translate

Translate:
- visible JSX text, headings, buttons, table headers, empty states, badges (display label only)
- `placeholder`, `title`, `alt`, `aria-label`, `sr-only` text
- `toast.*()` messages, `confirm()` / `alert()` text, dialog titles and descriptions
- zod validation messages
- select and radio option LABELS

Never translate or change:
- stored values: select `value`s, enum values written to Convex (`"Yes"`, `"No"`, `"male"`, status strings, service names, report types), keys of objects saved in the database. If a component displays a stored English enum, map it to a label at render (`t(\`status.${value}\`)`) and keep the stored value.
- medical codes (ICD-10, CVX, LOINC), drug names, vaccine and antigen names, lot numbers, units (`mg`, `mL`, `kg`, `cm`, `mmHg`, `bpm`, `°C`, `SaO2`)
- data typed by the doctor or the parent (names, notes, diagnoses, service names)
- AI prompts and AI request bodies (for example the `The patient's information is ...` body in the appointment forms, `lib/prompts.ts`, `app/api/ai/**`, `app/workflows/**`, `convex/whatsappPrompts.ts`). AI output language is a separate decision.
- `console.*` text, analytics event names, route paths, query params, CSS classes, test ids
- the action names passed to `requireSubscription()` / `requireFeature()` (`hooks/use-subscription-guard.tsx`, `components/subscription-dialog.tsx`): the dialog picks its icon from the English text. The `billing` agent converts this mechanism to keys first; other agents keep passing English text until then.
- `metadata` / `generateMetadata` exports (stay English in this pass)
- anything under `convex/` (see section 8)

### Terminology decision (owner)

The code says "appointment" for two different things. Keep them apart, also in the English key names:
- a visit record (`appointments` table, `add-record`, `edit-appointment`): French "consultation". Keys live in `appointments`.
- a scheduled future slot (`telehealthAppointments`, portal booking): French "rendez-vous". Keys live in `telehealth` or `portal`.

If one English sentence is used for both meanings, make two keys. All other fixed terms are in the glossary of `TRANSLATION_GUIDE.md`.

## 6. Dates and numbers

Use the active locale. Do not add new `toLocaleDateString("en-US")` calls.
- Client: `const { formatDate, dateTime, number } = useLocaleFormat()` from `hooks/use-locale-format.ts`.
  - date-fns pattern: `formatDate(date, "PPP")`. Prefer the localized tokens `P`, `PP`, `PPP`, `p` over fixed English patterns like `"MMM d, yyyy"`.
  - Intl preset: `dateTime(new Date(ts), DATE_MEDIUM)` with presets from `lib/i18n/format.ts`.
- Server: `const format = await getFormatter()` from `next-intl/server`, or `formatDateFns(date, pattern, await getLocale())`.
- next-intl formatters use the time zone `America/Port-au-Prince` (`DEFAULT_TIME_ZONE`) on server and client. Plain `date-fns` and `toLocale*` calls use the browser time zone, as before.
- Convert a date call when you touch its file. Do not mass-convert files you do not own.

## 7. Key naming

- camelCase, grouped by page or section: `list.title`, `form.weightPlaceholder`, `detail.noVaccines`, `toast.saved`, `validation.weightMin`.
- Maximum 3 levels inside a namespace.
- Reuse `common` keys for: save, cancel, delete, edit, update, add, close, back, next, previous, submit, confirm, retry, tryAgain, loading, saving, search, select, print, download, upload, view, yes, no, none, all, optional, required, areYouSure, cannotBeUndone, notFound, dashboard.
- ICU apostrophe: in any message with `{...}` or `<tag>`, use the typographic apostrophe `’` (a straight `'` is the ICU escape character). Use `’` everywhere in French.
- No em dash (—) in user-facing text, in either language. Use a comma, a colon or a new sentence.

## 8. Strings outside `app/` and `components/` (not converted in this phase)

These texts reach users but live in `convex/` or in emails. Do not convert them now. Recommendation per group:

| Group | Where | Recommendation |
|---|---|---|
| Transactional emails | `convex/emails/*.tsx` (magicLink, resetPassword, verifyEmail, verifyOTP, welcome, portalInvitation, portalNotification, telehealthNotification), `convex/email.tsx` (subjects), `app/api/send`, `app/api/contact`. Root `emails/welcome.tsx` has no import. There are no email templates in `app/user/patients` | Add a `language` field to the recipient (doctor: `appUsers`/`doctors`; parent: `patientAccounts`), written by the language switcher through a Convex mutation (the sister app uses `appUsers.setLanguage`). Pass `locale` into each template and keep a small typed dictionary per template in `convex/emails/i18n.ts` (`next-intl` does not run in Convex). |
| Portal notifications | `convex/portalNotifications.ts`, `convex/telehealthNotifications.ts` (titles and messages built with `childName`, drug and exam names) | Store `params` next to the existing notification `type` and render the text in the portal UI with `t("notifications.<type>", params)` in the `portal` namespace. The table already stores a `type`. Old rows keep their stored English text as a fallback. |
| Errors thrown to the UI | about 218 `throw new Error(...)` in 30 `convex/*.ts` files (mostly "Not authorized", "Not authenticated", "... not found") | Do not translate in Convex. Throw `ConvexError({ code: "NOT_AUTHORIZED" })` with stable codes, and map codes to text in the client (`common.errors.<code>`, owner adds them). About 17 client files show an error `.message` in a toast today; the agents of those areas should switch to a generic translated toast when they see it. |
| API route errors | `app/api/**` JSON error bodies (41 routes, about 36 with a message), `lib/rate-limit.ts`, `lib/subscription-check.ts`, `lib/ai/errors.ts` | Same as above: return a stable `code`, translate in the calling component. |
| WhatsApp texts | `convex/whatsapp*.ts`, `convex/whatsappTools/`, `convex/whatsappFormat.ts`, `convex/whatsappPdf.ts` | Use the doctor's stored `language`. Keep a `wt(key, locale, params)` dictionary inside Convex, like the sister app. AI replies: add the language to the system prompt, do not translate prompts. |
| Printed documents | client print components (`components/print*.tsx`, `printReceipt.tsx`, `printVaccines.tsx`, print pages) | These are UI files and belong to the namespaces above. They print in the doctor's UI language. If a practice later needs a print language different from the UI, add a per-print language select. `convex/whatsappPdf.ts` follows the WhatsApp rule. |
| AI prompts and outputs | `lib/prompts.ts`, `app/api/ai/**`, `app/workflows/**`, `convex/portalAi.ts`, `convex/ai.ts` | Do not translate prompts. Add "Answer in French" / "Answer in English" from the active locale where the output is shown to the user (decision for the owner). |
| Metadata | `metadata` exports in layouts and pages | Keep English for now. `generateMetadata` with `getTranslations` makes the route dynamic under `cacheComponents`; decide later. |

## 9. Verification (required before you finish)

1. `npx tsc --noEmit` passes (typed keys catch typos and missing keys).
2. `npm run i18n:check` lists only "missing key" lines for keys you just added (the translator adds the French). It must show no "extra key" and no "placeholders differ" for your namespace. The full check must pass before release.
3. `npx eslint <your files>` has no new errors.
4. `grep` your files for leftover English: `>[A-Z][a-z]`, `placeholder="`, `title="`, `aria-label="`, `toast.`.
5. Report: files changed, number of keys added, stored values you kept, strings you skipped and why, words you suggest for `common`.
