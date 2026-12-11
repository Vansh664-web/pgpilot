# Database schema

Project: Supabase (Postgres 15+), migrations in `supabase/migrations/`, applied
in order `0001` → `0015`. Live project: `PGPilot` (`lnayshhguiljwvkoztzz`).

## Core entities

| Table | Purpose | Key constraints |
|---|---|---|
| `organizations` | Owner orgs; `owner_user_id` → auth.users | RLS on |
| `organization_members` | membership + role (`org_role` enum) | RLS on |
| `properties` | PGs; `organization_id` owns everything below | RLS on |
| `floors`, `rooms`, `beds` | inventory; `beds.status`: vacant/occupied/notice/reserved | bed belongs to property+room |
| `tenants` | tenant records per property | RLS on |
| `stays` | dated bed occupancy (`stay_range` daterange, `stay_no_overlap`) | overlap exclusion constraint |
| `bookings` | marketplace booking lifecycle | status enum pending→approved→confirmed→completed / rejected,cancelled; `booking_range` overlap exclusion; `idempotency_key` unique |
| `booking_reservations` | bed holds; partial unique index on `bed_id` where status in (held, confirmed) | one active hold per bed |
| `booking_payments` | gateway captures, `unique(provider, provider_payment_id)` | see note below |
| `booking_events` | audit trail of every transition | RLS on |
| `agreements`, `deposit_ledger` | agreement drafts and deposit movements | |
| `invoices` / `payments` | rent billing; `payments` is the ledger used by check-in/out | |
| `knowledge_documents`, `knowledge_chunks` | RAG store; chunks carry `vector(768)` embeddings | org-scoped |
| `ai_conversations`, `messages`, `ai_tool_runs`, `ai_tool_logs` | AI audit trail | RLS on |
| `webhook_events` | webhook idempotency + payload log | unique on (provider, event id) |

## Booking engine functions (security definer)

- `bed_availability(property_id)` — set-returning availability check.
- `create_booking_request(...)` — validates + locks the bed, creates booking +
  hold; idempotent on `p_idempotency_key`.
- `decide_booking(booking_id, actor_id, approve, reason)` — owner/manager only.
- `confirm_booking_payment(...)` — replay-safe; flips booking to `confirmed`.
- `check_in_booking(booking_id, actor_id)` — tenant upsert, stay + first invoice.
- `check_out_booking(booking_id, damage, notes)` — settles deposit, frees bed.
- `expire_booking_holds()` — cron; releases stale holds.

## Migration notes & incidents

- `0012_booking_engine` originally created `booking_payments` with `create table
  if not exists`, silently keeping the `0009` shape (`payment_status` enum, no
  `payload`/`verified_at`). Live confirmation of payments failed until
  `0013_booking_payments_reconcile` widened the column set and moved `status`
  to `text` with a `('captured','refunded','failed')` check.
- `check_in_booking` compared `payments.month` (date) to a text value and threw
  `42883`; fixed in `0014_check_in_date_cast` (month kept as `date`).
- `check_out_booking` built `daterange(start, current_date)` which throws when
  check-out precedes the stay start; hardened in `0015_checkout_empty_range`
  with `greatest(current_date, start_date)`.
- All three were found by `supabase/tests/booking_engine.sql`, which runs the
  full lifecycle in one transaction and rolls back. It drops four FK
  constraints to `auth.users` for the duration of the test (re-created by the
  rollback) because fixtures cannot insert into `auth.users`.

## RLS status

85 public tables; 72 have RLS enabled. The 13 without are tracked in
`docs/security/rls_remediation.sql` (draft, **not applied**). Until it is
applied, those tables must only be reached through the service role on the
server — never from the anon key. See `docs/security.md`.
