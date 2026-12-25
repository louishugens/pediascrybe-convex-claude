# Admin area and audit log

## Make an account admin

The account must exist already. A parent account is refused. An admin keeps every
doctor function. Deploy the Convex functions first, then run:

```sh
npx convex run adminSetup:setRole '{"email": "you@example.com", "role": "admin"}' --prod
```

Use `"role": "doctor"` to go back. Leave out `--prod` for the dev deployment.
The change is written to the audit log.

## Access

`appUsers.role` decides. Every public function in `convex/adminStats.ts` and
`convex/auditLogViewer.ts` starts with `getAuthenticatedAdmin`. The guard in
`components/admin/admin-role-guard.tsx` only redirects.

## Audit log

- Write entries with `logAudit` or `logDoctorAudit` (`convex/auditLog.ts`). They never throw.
- `details` holds ids, field names and counts only. No name, address or medical content.
- A new action goes in `AUDIT_ACTIONS`, in `convex/schema.ts`, and in both
  `messages/*/admin.json`. A new `entityType` goes in `AUDIT_ENTITY_TYPES`
  (`components/admin/audit-entry.tsx`) and in the same messages.
- Entries are deleted after 365 days, every day at 02:00 UTC.

## Dashboard figures

`adminStats` counts the tables in small batches every day at 05:00 UTC, or when
an admin asks for it, and keeps the result in one `adminStatsSnapshots` row.

## Deploy order

Convex first, then the web app. The Convex changes only add fields, indexes and functions.
