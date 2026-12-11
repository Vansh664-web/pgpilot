# Architecture

## Overview

PGPilot is a single Next.js application serving three audiences on one Postgres
database (Supabase):

| Surface | Where | Auth |
|---|---|---|
| Public marketplace (`/`, `/discover`, `/pg/[slug]`) | `apps/web` | anonymous |
| Owner studio (`/dashboard`, `/bookings/*`, `/ai`, `/deposits` …) | `apps/web` | Supabase session + org membership |
| Tenant portal (`/portal/*`) | `apps/web` | Supabase session, tenant scope |
| Super admin | `apps/web/app/super-admin` + `/api/super-admin/*` | `SUPER_ADMIN_SECRET` header |
| Cron (rent generation) | `/api/cron/*` | `CRON_SECRET` bearer |

## Key design decisions

**Thin middleware, thick API routes.** `apps/web/middleware.ts` only checks
that a `pgpilot_session` cookie exists and redirects to `/login` when it does
not. The cookie is a hint, not proof: every privileged API route re-validates
the session against Supabase (`getUser`) and then checks organization
membership / role. A forged cookie therefore gets redirected in the UI but is
rejected with 401/403 by the APIs — verified by the E2E "forged session" suite.

**Database is the arbiter of booking safety.** All booking mutations go through
security-definer functions in `0012_booking_engine.sql`:
`create_booking_request` (row lock on the bed, 30-minute hold via
`booking_reservations`, idempotency key), `decide_booking` (owner/manager
check), `confirm_booking_payment` (replay-safe), `check_in_booking` /
`check_out_booking`. Frontend state is never trusted for availability.

**AI is scoped and grounded.** `/api/ai/*` resolves a scope (`owner` | `tenant` |
`marketplace`) from the session, never from the request body. The model may
only call whitelisted tools (`apps/web/lib/ai/tools.ts`) with typed
inputs; answers are grounded in retrieved context (`lib/ai/rag.ts`, pgvector
cosine over `knowledge_documents`) or tool output. If Gemini is unreachable,
the route degrades to deterministic demo behavior (`lib/ai/fallback.ts`) rather
than erroring or hallucinating.

**One schema, two readers.** The web app uses the Supabase anon key + RLS for
reads where possible and the service role for privileged writes (server-only,
`lib/supabase/server.ts`). The mobile app (`apps/mobile`) talks to Supabase
directly with the anon key + RLS.

## Data flow — booking a bed

1. `POST /api/bookings/request` → `create_booking_request` (bed row locked,
   hold created, overlap rejected via `booking_reservations_active_bed_idx`).
2. Owner decides: `POST /api/bookings/[id]/decision` → `decide_booking`
   (only the owning org's members may approve).
3. On approval, `payment-link` creates a Razorpay link; status stays `approved`
   until the gateway calls back.
4. `POST /api/webhooks/razorpay` → signature-verified, idempotent insert into
   `booking_payments`, booking flips to `confirmed` inside
   `confirm_booking_payment`.
5. Check-in (`check_in_booking`) creates/retrieves the tenant, the stay, marks
   the bed occupied and issues the first rent invoice. Check-out settles the
   deposit (`check_out_booking`) and frees the bed.

## Failure isolation

- Missing Razorpay/Gemini config → explicit 503 or demo mode, never a silent fake success.
- AI search runs rules first; Gemini is consulted behind a 2.5s race with a
  rules fallback, so marketplace search never hangs on the model.
- Every AI call and tool run is logged (`ai_tool_runs`) for audit.

## Layout of the monorepo

- `apps/web` — the product (App Router). `lib/` holds server logic: `ai/`,
  `payments/`, `bookings/`, `billing.ts` (pure, unit-tested).
- `apps/api` — NestJS skeleton (health + auth guard) wired for future services.
- `packages/*` — shared stubs (validation, database types, ui) reserved for
  extraction; currently the web app is self-contained.
- `supabase/migrations` — append-only migrations; never edit an applied one.
