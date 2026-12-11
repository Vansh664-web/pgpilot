# PGPilot — Implementation Status

Last updated: 2026-12-12 (Asia/Kolkata). This file replaces the Phase 0/1 notes;
see git history for the original remote-workspace record (kept below for the
audit trail).

## State by part

| Part | Scope | Status |
|---|---|---|
| 1–8 | Monorepo, web app, owner studio, marketplace, portal | Done (as built going into this session) |
| 9 | AI + RAG (chat, embeddings, tools, fallback) | **Done** — migrations `0011`/`0012` applied live; scoped tools; 2.5s rules-first fallback |
| 10 | Booking engine (atomic holds, payments, check-in/out) | **Done, verified live** — see migrations `0012`–`0015`; 16/16 integration checks pass |
| 15 | Testing & QA | **Done this session** — see `docs/testing.md` for exact numbers |
| 16 | Documentation | **Done this session** — see `docs/` index in `README.md` |

## Verification snapshot (2026-12-12)

- Unit: 33/33 · API: 9/9 · E2E: 21/21 · Security: 14/14 (1 advisory) · Perf: 7/7 in budget
- Booking engine SQL integration: 16/16 steps OK
- Typecheck clean · production build exit 0 (61 routes) · pnpm `--frozen-lockfile` reproducible

## Known issues / advisories

1. `pgpilot_session` cookie lacks `HttpOnly`/`Secure` (set client-side). Boundary
   is server-side, but the cookie should move into a route handler.
2. RLS disabled on 13 tables; draft fix in `docs/security/rls_remediation.sql`,
   not applied.
3. `.env.local` service-role key belongs to a different Supabase project — the
   PGPilot project's correct key is needed for full live verification.
4. `.next` was rebuilt from scratch after lockfile switch to pnpm-managed
   `node_modules`; build verified after the switch.

## Recently resolved (this session)

- `booking_payments` schema drift (0009 vs 0012) — 0013 reconcile; payment
  confirmation was previously impossible in production.
- `check_in_booking` date/text comparison — 0014.
- `check_out_booking` range crash on same-day check-out — 0015.
- Demo marketplace listings 404'd on `/pg/[slug]` — demo fallback added.
- Full E2E suite green against a production server (was failing on marketplace
  404s + selector drift).

## Open items (not blocking)

- Apply `docs/security/rls_remediation.sql` after review.
- Push to GitHub (not done — awaiting owner request).
- Push of `main` is 10+ commits ahead of `origin/main`.

---

## Phase 0–1 history (2026-12-11)

- Remote workspace verified: Kaggle MCP auth OK; notebook `vanshgarg664/pgpilot-dev-check` ran.
- Remote file create/read verified at `/kaggle/working/pgpilot-remote-check/`.
- GitHub repo created (private): https://github.com/Vansh664-web/pgpilot
- Phase 1 bootstrap was completed locally since then; the monorepo now contains
  `apps/web`, `apps/api`, `apps/mobile`, `packages/*` (stubs), and `supabase/`.
