# Unfinished work (drafts)

A doctor who leaves a form before he saves it finds it again under **Unfinished**. He sees it in five places:

- the sidebar item, with a count;
- the dashboard card;
- the banner on the patient page (Resume, Discard);
- the restore banner on the form;
- the page `/user/drafts`.

A small line under the save button says "Saved in Unfinished at HH:MM". The word on screen is "Unfinished" ("Inachevé"). The app never calls a clinical document a draft.

Ported from the main Pediascrybe app (`origin/main`, December 2026) and joined to this app's safe-save logic (`hooks/use-safe-form.ts`).

## What is kept, per form

| Form | Form type | Target | What is kept |
|---|---|---|---|
| New visit | `consultation_new` | none | every field |
| Visit edit | `consultation_edit` | visit | every field, compared with the saved visit |
| Exams (in a visit or alone) | `lab_order` | visit, or none | lines, picked visit |
| Prescription (in a visit or alone) | `prescription` | visit, or none | lines, picked visit |
| Recommendation | `recommendation` | visit | the text, compared with the saved text |
| New report | `report_new` | none | type, content |
| Report edit | `report_edit` | report | type, content, compared with the saved report |
| New patient | `patient_new` | none (no patient yet) | every field |
| New receipt | `receipt_new` | none | currency, date, lines |
| Receipt edit | `receipt_edit` | receipt | currency, date, lines, compared with the saved receipt |

Not covered: patient edit, vaccine record, file upload, profile. These forms ask "Leave without saving?" as before.

## Rules

- **Author only.** Every function in `convex/drafts.ts` finds the caller's doctor account and reads or writes only its rows. Parents, other doctors and signed-out callers get empty lists and refusals.
- **Never a confirmation by itself.** Nothing clinical exists until the doctor saves the form.
- **Never anywhere else.** Not on the portal, not sent to an AI model, not in search, print, history or exports. Only `convex/drafts.ts` reads the table; the other modules call the delete hooks only. `e2e/unit-drafts-privacy.spec.ts` checks this.
- **AI text.** While ScrybeGPT writes, the doctor's own text is kept, not the half-written suggestion. A finished suggestion is kept like typed text.
- **Expiry.** 30 days after the last edit (daily cron `drafts-expiry-purge`, 04:00 UTC). The list marks the last 7 days.
- **Patient deleted.** His unfinished forms go too (`patients.remove`, WhatsApp undo).
- **Last write wins** on `updatedAt`. A late write or delete never removes a newer edit from another device.
- **Size.** Over 200 KB the server refuses and the text stays on the device ("On this device only").

## One save path

`useSafeForm` is the only code that saves. `useDraft` (`lib/drafts/use-draft.ts`) never saves a record.

- A successful save deletes the unfinished copy, on the device and on the server. The record mutation also deletes it, in the same transaction. Each form deletes its own copy only.
- A failed save keeps the page, the typed values and the unfinished copy.

## Leaving a form

A form that keeps its text does not ask "Leave without saving?". The text is written 2 seconds after the last change, and at once when a field loses the focus, the tab is hidden, or the page closes.

The question comes back when the text is not kept:

- the search for an unfinished copy is not finished;
- the restore banner waits for an answer;
- neither the device nor the server could store the text.

Limit: a tab closed less than about 1 second after the last key can lose the last words.

Next.js keeps recent pages alive with their typed text. So the form looks for its unfinished copy each time it is shown. Text that was discarded or saved elsewhere in the meantime does not come back.

## The device copy

- Its own IndexedDB database `ps-drafts`, sealed with AES-GCM and a key that cannot be exported. Ids, form type and times are in clear; content and patient name are sealed.
- It belongs to one account. Nothing is readable until the signed-in account claims it (`DraftDeviceClaim`). Another account that signs in on the same browser, a parent included, wipes the rows unread and unsent.
- The device copy is written first. It goes to the server when online, on reconnect, and every minute.
- A refusal that no retry can change (patient deleted) stops the retries. The text stays on the device.
- Sign-out sends what is left, warns when something could not be sent, then deletes the database.

## Not ported, and why

- End-of-day reminder: this app has no notification bell for doctors.
- Idle lock, staff accounts, telehealth call notes, exam and ROS cards, Tanner block, ICD codes, sibling, assistant tools: this app does not have them.
- Offline version of the Unfinished page: offline, the page shows the existing "not available offline" message. The restore banner on the visit and new-patient forms works offline.

## Deploy

Convex first, then the web app. The change is additive: one new table, one new cron, two new audit actions.
