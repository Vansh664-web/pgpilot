# API specification

Base URL (prod): `https://<your-domain>` (Next.js route handlers under `apps/web/app/api`).
Auth column: `session` = Supabase session cookie (`pgpilot_session`) validated
server-side; `secret` = shared-secret header; `public` = no auth (rate-limited
by platform).

## AI

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/ai/chat` | POST | session | Owner/tenant assistant. Body: `{ message, surface: "owner"\|"tenant" }`. Returns `{ reply, mode, model, conversationId, tools[], sources[] }`. Owner scope adds financial tools; tenant scope is read-only and tenant-scoped. |
| `/api/ai/search` | POST | public | Marketplace NL search. Rules parse first; Gemini consulted behind a 2.5s race; deterministic fallback. |
| `/api/ai/knowledge` | POST/GET | session (owner) | Upload/list knowledge docs for RAG; validate → extract → chunk → embed → store. 401 before config check. |

## Bookings

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/bookings/availability` | GET | public | `?property_id&from&to` → available beds via `bed_availability`. |
| `/api/bookings/request` | POST | public | Create booking + hold (idempotent via client key). |
| `/api/bookings/[id]/decision` | POST | session (org member) | Approve/reject; owner-only enforced in SQL. |
| `/api/bookings/[id]/payment-link` | POST | session (org member) | Create Razorpay link; booking must be `approved`. |
| `/api/bookings/[id]/checkin` | POST | session (org member) | `check_in_booking` RPC. |
| `/api/bookings/[id]/checkout` | POST | session (org member) | `check_out_booking` RPC; optional `damage_deduction`. |
| `/api/bookings/expire` | POST | `CRON_SECRET` | Release expired holds. |

## Payments

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/payments/razorpay/order` | POST | session | Create Razorpay order for rent/deposit. |
| `/api/payments/razorpay/verify` | POST | session | Verify checkout signature (HMAC, timing-safe). |
| `/api/payments/razorpay/refund` | POST | session (owner/admin) | Initiate refund. |
| `/api/payments/create-link` | POST | session | Razorpay payment link. |
| `/api/payments/reconcile` | POST | `CRON_SECRET` | Reconcile gateway settlements. |
| `/api/payments/settings` | GET/PUT | session (owner) | Gateway config for the org. |
| `/api/billing/checkout` | POST | session | SaaS subscription checkout. |
| `/api/webhooks/razorpay` | POST | signature | Raw-body HMAC verify, `webhook_events` idempotency, then `confirm_booking_payment`. Missing secret → 503, bad signature → 400/401. |
| `/api/webhooks/booking` | POST | signature | Same pattern for booking events. |

## Cron

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/cron/generate-rent` | POST | `CRON_SECRET` | Create next-month rent invoices. |

## Super admin

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/api/super-admin/metrics` | GET | `SUPER_ADMIN_SECRET` | Platform metrics. |
| `/api/super-admin/verify-property` | POST | `SUPER_ADMIN_SECRET` | Verify/unverify a property listing. |
| `/api/super-admin/extend-trial` | POST | `SUPER_ADMIN_SECRET` | Extend an org trial. |

## Error contract

- `401` unauthenticated, `403` wrong role/scope, `404` unknown booking/property,
  `409` state conflict (e.g. `BED_RESERVED`, `INVALID_STATE`), `503` missing
  server config (Razorpay/Gemini), `200` with `mode: "demo"` when AI degrades.
- Booking state errors are raised inside SQL and surfaced as `{ error: code }`,
  e.g. `BOOKING_NOT_FOUND`, `BOOKING_NOT_CONFIRMED`, `BED_RESERVED`.

## Idempotency

- `POST /api/bookings/request` accepts/echoes an idempotency key; replays return
  the original booking.
- Webhooks store provider event ids; replays are no-ops.
- `confirm_booking_payment` is replay-safe at the SQL layer.
