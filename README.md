# PGPilot

India-first PG (paying guest) management SaaS plus a public accommodation
marketplace. One product, two audiences: **owners** run their PG from an owner
studio (bookings, rent, tenants, deposits, AI assistant), and **students &
professionals** discover listings, enquire, and book a bed.

Stack: Next.js 15 (App Router) · React 19 · Supabase (Postgres + Auth + RLS) ·
Razorpay · Google Gemini · pnpm + Turborepo.

## Repository layout

```
apps/web        Next.js app — public marketplace, owner studio, tenant portal (port 3210 in prod docs)
apps/api        NestJS API scaffold (health + auth guard tests live here)
apps/mobile     Expo / React Native app (Expo Router)
packages/*      shared, validation, database, api-client, ui, config (stubs)
supabase/       migrations 0001–0015 + integration tests (tests/booking_engine.sql)
tests/          e2e/ (Playwright), security/ (HTTP black-box), perf/ (latency budget)
docs/           architecture, security, AI, testing, deployment docs
```

## Quick start

```bash
pnpm install --frozen-lockfile
cp apps/web/.env.example apps/web/.env.local   # fill in Supabase + Gemini + Razorpay
pnpm --filter @pgpilot/web dev -- -p 3210      # http://localhost:3210
```

The booking engine, AI tools, and payments all need a real Supabase project.
Without one, public pages render from demo seed data and AI routes fall back to
canned demo answers.

## Testing

```bash
npm test              # unit (vitest, 33 tests) + API tests (jest, 9 tests)
npm run test:e2e      # Playwright, 21 tests against a production build
npm run test:security # HTTP black-box checks, 14 checks
npm run test:perf     # latency budget, 7 routes
```

Integration test for the booking engine (runs in one rolled-back transaction
against a Supabase project): see `docs/testing.md` and `supabase/tests/booking_engine.sql`.

## Docs

- `docs/architecture.md` — system overview
- `docs/database-schema.md` — tables, RLS, migrations
- `docs/api-specification.md` — HTTP routes and their auth
- `docs/security.md` — headers, sessions, RLS, advisories
- `docs/ai-architecture.md` — retrieval, tools, guardrails
- `docs/deployment.md` — production deploy
- `docs/testing.md` — every suite and its last verified result
- `docs/mcp-usage.md` — MCP servers used and how
- `docs/kaggle-remote-workspace.md` — remote execution notes
- `docs/recovery-guide.md` — restore/rollback runbook
- `docs/IMPLEMENTATION_STATUS.md` — what is done, what is pending

## Rules

- Never commit `.env*` files; `SUPABASE_SERVICE_ROLE_KEY` is server-only.
- Do not weaken RLS or the API auth checks to make a test pass.
- `docs/` is the source of truth; keep it in sync when behavior changes.
