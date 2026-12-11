# Recovery guide

Runbooks for common failures. Verify each step before moving on; when in
doubt, preserve data over availability.

## Triage order

1. Site down / 5xx → check deploy logs and Supabase status.
2. Payments not confirming → check Razorpay webhook delivery + `webhook_events`.
3. AI answers wrong/unavailable → check Gemini quota and `ai_tool_runs` logs.
4. Booking conflicts → inspect `booking_reservations` before touching data.

## Production build won't start

- `pnpm install --frozen-lockfile` then `pnpm --filter @pgpilot/web build`.
- Do not run `next build` while a dev/prod server is running on the same
  `.next` directory — kill it first (`pkill -f next-server`) or the build
  corrupts `.next` with missing-manifest errors.
- On memory-tight machines (<8 GB), close editors/browsers during the build;
  the full build needs ~2–4 GB.

## Database under pressure / bad migration applied

Migrations are forward-only. Do **not** edit an applied migration file; write a
new one (`0016_*.sql`) that reverts or fixes. If the bad migration damaged
data:

1. Take a logical dump first: `supabase db dump` (or `pg_dump`) so you can inspect
   what changed.
2. Identify rows created/changed by the migration (`created_at` windows).
3. Restore those tables from a PITR snapshot (Supabase PITR, if enabled) into a
   scratch database, then reconcile — never truncate production blindly.
4. Re-apply remaining migrations in order.

## Webhook backlog / payment confirmations missing

1. Check Razorpay dashboard delivery attempts; note failing event ids.
2. `select * from webhook_events order by created_at desc limit 50;`
3. For `payment.captured` events with no booking update, replay via
   `/api/webhooks/razorpay` with the stored payload (signature must match —
   use Razorpay's "Resend" in the dashboard, or re-sign with the webhook
   secret). The handler is idempotent; replays are safe.
4. Reconcile against Razorpay settlements with `POST /api/payments/reconcile`.

## Booking engine stuck states

- **Bed occupied but booking not confirmed**: an owner probably walked away
  mid-flow. Check `booking_reservations` for `held` rows past `expires_at`,
  then run `POST /api/bookings/expire` (or `select * from expire_booking_holds()`).
- **"INVALID_STATE" on confirm**: the booking was not in `approved`. Inspect
  `booking_events` for the transition history before changing anything.
- **Double occupancy**: verify `stays` for the bed; if two active stays exist,
  close the older one manually via SQL in a transaction and file an incident.
  Do not "fix" by deleting rows.

## RLS misconfiguration exposed data

1. Enable RLS on the affected table immediately
   (`alter table ... enable row level security`).
2. Audit access logs for the table; notify affected orgs per policy.
3. Apply the relevant policies from `docs/security/rls_remediation.sql`.
4. Rotate any keys that were issued to clients during the exposure window.

## Auth lockout / session issues

- Studio bounces to `/login` despite valid credentials → check Supabase Auth
  project status and the `pgpilot_session` cookie (Secure, SameSite=Lax). The
  cookie is a hint only; APIs re-validate, so check Supabase Auth logs next.
- Mass invalid sessions after a deploy that changed cookie name/attributes →
  users simply log in again; no data risk.

## Rollback of an application release

Deploys are immutable build artifacts. Roll back by redeploying the previous
artifact/commit. Database migrations are **not** rolled back automatically —
keep them backward-compatible for at least one release (expand/contract).

## Data backup expectations

- Supabase PITR (if enabled on the project) is the primary safety net.
- Weekly logical dump (`pg_dump --format=custom`) stored outside Supabase.
- Verify restores quarterly; an untested backup is not a backup.

## When to escalate

- Any sign of cross-tenant data access → treat as an incident: stop writes
  (maintenance mode), preserve logs, notify the owner within 24h.
- Payment integrity issues → involve Razorpay support with webhook event ids.
