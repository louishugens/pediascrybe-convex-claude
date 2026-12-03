# Performance notes: phase B (Next 16.4.6, instant navigation)

Branch `next-164`, from `587073d` (live main, phase A: paged lists, 9 loading frames).
Local commits only. Nothing pushed or deployed. No Convex function, schema or
auth-configuration change: the frontend can ship alone.

## What changed

1. **Upgrade** (`26103b4`): `next` 16.2.1 -> 16.4.6 (exact), `eslint-config-next`
   16.1.1 -> 16.4.6 (exact). react 19.2.4 already meets the 16.4.6 peer range.
   Installed with `npm install --before=2026-11-25T00:00:00Z` so that every new
   transitive version is at least 7 days old.
2. **Lint** (`451d440`): ESLint 9 flat config `eslint.config.mjs` (same file as
   the main app); `.eslintrc.json` removed; `npm run lint` = `eslint .`.
   Result: 0 errors, about 820 warnings (pre-existing rules downgraded to warn).
3. **Partial Prefetching + guards** (`1a0e381`): `partialPrefetching: true`.
   `DoctorRoleGuard` / `PortalRoleGuard` render the pages while the session
   and app user are still resolving (each page shows its own skeleton), so
   pages prerender into the App Shell. See "Auth" below.
4. **Routes** (`9f827f6`):
   - Patient list page + loading frame moved to `app/user/patients/(list)/`.
     The list skeleton no longer wraps `/user/patients/[id]/**` (this was the
     phase-A side effect: dashboard -> patient showed the list skeleton).
   - Patient overview page + loading frame moved to
     `app/user/patients/[patientId]/(withLayout)/(overview)/`, so other patient
     sub-pages do not flash the overview skeleton.
   - Patient overview awaits `params` inside each Suspense boundary.
   - `export const instant = true` on: `/user`, `/user/patients`, patient
     layout, patient overview, visit (`[appointmentId]`), vaccines, receipts,
     reports, `/user/profile`, `/user/edit-profile`.
5. **Skeletons** (`555e1d6`): every client page that replaced the whole page
   with a spinner while Convex data loaded now shows a structure-matching
   skeleton and ships the same component as its `loading.tsx`. Skeleton files
   copied from the main app (`components/skeletons/*`), same primitives.
6. **Links** (`5786400`): gated sidebar items and Add Patient stay buttons (the
   subscription check runs first) and prefetch on hover/focus.
7. **Build fixes** (`19e3d41`): outer layout Suspense back with a full
   `AppShellSkeleton` (see gotcha 1); `/user/test-error` throws after mount.

## Package versions (before -> after, publish date of the new version)

| Package | Before | After | Published |
|---|---|---|---|
| next | 16.2.1 | 16.4.6 | 2026-11-09 |
| eslint-config-next | 16.1.1 | 16.4.6 | 2026-11-09 |
| @next/env, @next/swc-* | 16.2.1 | 16.4.6 | 2026-11-09 |
| @next/eslint-plugin-next | 16.1.1 | 16.4.6 | 2026-11-09 |
| typescript-eslint, @typescript-eslint/* | 8.51.0 | 8.74.0 | 2026-11-23 |
| eslint-plugin-react-hooks | 7.0.1 | 7.1.1 | 2026-04-17 |
| sharp (inside next) | - | 0.35.5 | 2026-09-27 |
| @img/sharp-libvips-darwin-arm64 (inside next) | - | 1.3.4 | 2026-09-27 |
| postcss | 8.5.6 | 8.5.23 | 2026-07-24 |
| nanoid | 3.3.11 | 3.3.20 | 2026-10-05 |
| @swc/helpers (hoisted) | 0.5.15 (nested) | 0.5.23 | 2026-05-27 |
| @emnapi/runtime | 1.7.1 | 1.11.3 | 2026-07-25 |
| semver (nested) | 7.7.3 | 7.8.6 | 2026-11-02 |
| minimatch (nested, typescript-estree) | 9.0.5 | 11.0.9 | 2026-11-16 |
| brace-expansion (nested) | 2.0.2 | 5.1.0 | 2026-11-23 |
| ignore (nested) | 7.0.5 | 7.0.16 | 2026-11-17 |
| ts-api-utils | 2.3.0 | 2.5.0 | 2026-03-19 |
| @img/colour | 1.0.0 | 1.1.0 | 2026-03-01 |
| @eslint-community/eslint-utils | 4.9.0 | 4.9.1 | 2025-12-31 |
| new: @isaacs/nonrecursive-glob-match 1.1.0, balanced-match 4.0.4, detect-libc 2.1.2 | | | all older than 7 days |

Lock-file scope: only the dependency trees of `next` and `eslint-config-next`.
A plain install picked sharp 0.35.6, minimatch 11.0.10, brace-expansion 5.1.2
(younger than 7 days); `--before` replaced them.

## Gotchas

1. **usePathname in the chrome.** The sidebar, nav and breadcrumb call
   `usePathname()`. On dynamic routes this is request data, and outside a
   Suspense boundary the build fails (`blocking-prerender-client-hook`). The
   main app escapes this because its root layout has a boundary above the
   chrome. Here each layout keeps an outer boundary, with `AppShellSkeleton`
   as fallback. It only shows on a first load of a dynamic route. Client
   navigations keep the layout mounted; only the page slot re-renders.
2. **Guards and prerendering.** A guard that returns a spinner while the
   session resolves keeps every page out of the prerendered shell. The guards
   now render the pages during that phase. Pages that throw during render
   (only `/user/test-error`) then break the build.
3. **`instant` is dev-only in 16.4.6.** The docs: validation runs in `next dev`
   and shows in the dev overlay; the build is not affected. With the default
   `validationLevel: 'warning'` every page segment is validated in dev anyway.
   `instant` cannot be exported from a Client Component page, so client pages
   (patient labs, prescriptions, `/user/labs`, transactions, settings) rely on
   the implicit validation.
4. **Route groups.** `(list)` and `(overview)` do not change any URL. The
   breadcrumb reads the pathname, so it is unaffected.
5. **Service worker.** `app/sw.ts` is built and served at `/serwist/sw.js`,
   but no code registers it (no `navigator.serviceWorker.register`, no
   SerwistProvider, ever, in git history). Browsers never install it, so it
   cannot serve a stale shell. If it is ever registered: `skipWaiting: false`
   means a new worker waits for all tabs to close; set it to `true` as the main
   app did. Its page rules are NetworkFirst (HTML, RSC, RSC prefetch).
6. **`@serwist/next`** is still in `package.json` but unused (turbopack build).
7. Pre-existing `"use cache"` sites (create-receipt container, charts nav,
   CommonConditions AI classifier) are keyed on their inputs and read no
   session data; unchanged.

## Route table

Route kinds are the same before and after: static pages stay `○`, dynamic
patient/portal routes stay `◐` (partial prerender), `/user`, `/user/patients`,
`/user/profile`, `/user/edit-profile` stay `◐`. What changed is the content of
the prerendered shells (chrome + page skeletons instead of a spinner).

## Resume notes

All steps are committed. To verify again:

```
NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit
npx tsc --noEmit -p convex
npm run lint
NODE_OPTIONS=--max-old-space-size=6144 NEXT_PUBLIC_CONVEX_URL=https://ci-placeholder.convex.cloud \
  NEXT_PUBLIC_CONVEX_SITE_URL=https://ci-placeholder.convex.site \
  NEXT_PUBLIC_SITE_URL=https://claude2.pediascrybe.com SITE_URL=https://claude2.pediascrybe.com \
  RESEND_API_KEY=re_placeholder_ci STRIPE_SECRET_KEY=sk_test_ci_placeholder OPENAI_API_KEY=sk-placeholder \
  npx next build && rm -rf .next
```
