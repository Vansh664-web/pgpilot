# Testing

All commands run from the repo root unless noted. Latest full run: **2026-12-12**
on Omarchy (Linux, Node 26), against the production build (`next start` on
port 3210).

| Layer | Command | Result (last run) |
|---|---|---|
| Unit (vitest) | `npx vitest run` | **33/33 passed** (4 files: billing, signature, format, permissions) |
| API (jest + supertest) | `npm test --prefix apps/api` | **9/9 passed** (auth guard, health e2e) |
| E2E (Playwright) | `npx playwright test` | **21/21 passed** (mobile layout ×7, public journey ×7, session boundary ×8) |
| Security (HTTP black-box) | `node tests/security/http-security.mjs` | **14/14 passed**, 1 advisory (session cookie flags) |
| Performance budget | `node tests/perf/measure.mjs` | **7/7 within budget** (warm: home 20ms p50, AI search 3ms p50) |
| Booking engine integration | `supabase/tests/booking_engine.sql` via Supabase SQL | **16/16 steps ok** (transaction rolls back) |
| Type check | `npx tsc --noEmit` (apps/web) | clean |
| Production build | `next build` | exit 0, 61 pages |

## Unit tests

`tests/unit/*.test.ts` cover pure logic extracted for testability:
`apps/web/lib/billing.ts` (rent split, deposit settlement, late fees),
`apps/web/lib/payments/signature.ts` (Razorpay HMAC verify, timing-safe),
`lib/format.ts` (INR formatting), `lib/ai/permissions.ts` (scope guards).

## API tests

`apps/api/test/` — NestJS auth guard rejects anonymous/bad tokens; health
endpoint responds. Run with `cd apps/api && npm test`.

## E2E (Playwright)

`tests/e2e/*.spec.ts`, config `playwright.config.ts` (port 3210, chromium).
Runs against the production server — **not** the dev server (6 GB RAM machines
OOM otherwise). Covers: mobile layout at 390px, visitor journeys (landing,
discover, empty state, NL search, property page, 404), and session boundaries
(anonymous → login, forged cookie → 401 on privileged APIs, AI tool scoping).

Note: studio pages render client-side behind a "Loading workspace" gate, so
authenticated owner flows are covered at the API level (forged-cookie 401s,
AI tool allow-listing) rather than by clicking through the UI.

## Booking engine integration test

`supabase/tests/booking_engine.sql` runs the whole lifecycle in one transaction:
availability → request → idempotent replay → hold conflict → payment-before-
approval rejected → stranger cannot approve → owner approves → payment
confirms once → check-in creates tenant/stay/first invoice → deposit settles
→ bed freed. It drops four FK constraints to `auth.users` for the duration of
the transaction (re-created by the rollback) and **rolls everything back**.
Safe to run against production. Run it with `psql` or the Supabase SQL editor;
it must print `ok = t` for all 16 steps.

This test caught three real defects, fixed in migrations
`0013_booking_payments_reconcile`, `0014_check_in_date_cast`, and
`0015_checkout_empty_range` — including a live payment-confirmation failure.

## Security & performance

`tests/security/http-security.mjs` throws on any failed check and prints
advisories separately. `tests/perf/measure.mjs` warms then measures each route;
budgets are encoded in the script. Re-run perf after changing routing or
middleware.

## What is not covered yet

- No browser test of the authenticated owner flow (needs a seeded Supabase
  test user; blocked on the service-role key for the *PGPilot* project — the
  current key in `.env.local` belongs to a different project).
- No load test beyond the latency budget script.
- RLS enabled-table coverage is asserted by review, not automatically.
