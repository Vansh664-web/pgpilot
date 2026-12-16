# PGPilot — Implementation Status

Last updated: 2026-12-17 (Asia/Kolkata).

## State by part

| Part | Scope | Status |
|---|---|---|
| 1–8 | Monorepo, web app, owner studio, marketplace, portal | Done (baseline) |
| 9 | AI + RAG (chat, embeddings, tools, fallback) | Done (migrations `0011`/`0012`) |
| 10 | Booking engine (atomic holds, payments, check-in/out) | Done, verified live (`0012`–`0015`) |
| 15 | Testing & QA | Updated this session (see below) |
| 16 | Security / RLS / auth hardening | In progress locally (migration `0016` applied live) |

## Verification snapshot (2026-12-17, local)

- Unit: 33/33 pass (`npm run test:unit`)
- API: 9/9 pass (`npm run test:api`)
- E2E: 21/21 pass (`npx playwright test`)
- Security: 15/15 pass, 0 advisories (`node tests/security/http-security.mjs`)
- Perf: 7/7 in budget (`node tests/perf/measure.mjs`)
- Web typecheck: pass (`apps/web npx tsc --noEmit`)
- Mobile typecheck: pass (`mobile npx tsc --noEmit`)
- Web production build: pass (Next.js build exit 0)

## Security hardening applied (this session)

- Migration `0016_security_rls_and_schema_hardening` applied live (Supabase project `lnayshhguiljwvkoztzz`).
  - Repaired SECURITY DEFINER helper functions (`is_owner` / org/property access helpers).
  - Removed anon `qual=true` demo policies and revoked unsafe anon/authenticated table grants (including `tenant_accounts`).
  - Enabled RLS / added policies for exposed tables (amenities, property media, bookings/payments/subscription events, staff, complaints, etc.).
  - Public property reads restricted to published-safe columns/rows; public writes moved behind RPCs (`submit_public_visit/enquiry/report`).
  - Added missing schema columns/tables used by app (`booking_requests`, `checkflows`, profile email, property/org linkage, etc.).
- Studio auth: `/api/auth/session` verifies Supabase token and sets HttpOnly `pgpilot_session` cookie; client-side cookie writes removed.
- Portal auth: PIN login moved to server routes (`/api/portal/*`) with signed HttpOnly portal session cookie; portal data/actions scoped server-side.
- API hardening: timing-safe secret/signature checks, shared server Supabase clients, cron/super-admin auth checks, Razorpay webhook idempotency claim, payment confirmation writes use `paid_at`.
- Billing/payment endpoints now require authenticated studio user and derive owner from session (no trusted client `ownerKey`).

## Known issues / follow-ups

1. Local `apps/web/.env.local` `SUPABASE_SERVICE_ROLE_KEY` is invalid for the live Supabase project (401 from Supabase). Service-role flows (portal login, webhooks, cron, super-admin, payment links/settings, AI service scope) cannot be fully live-verified locally until the correct key is configured.
2. `PORTAL_SESSION_SECRET` is not set locally (portal sessions fall back to service key secret); set a dedicated secret in local/prod env.
3. Booking engine SQL 16-step integration script was not re-run in this session.
4. Demo/seed properties without `organization_id` still need org linkage/cleanup for org-scoped modules (vendors/tasks/salaries/attendance/announcements).
5. Mobile runtime flows were type-fixed but not end-to-end device-tested against the hardened schema.
6. Do not push/deploy to GitHub/Vercel until explicitly requested.
