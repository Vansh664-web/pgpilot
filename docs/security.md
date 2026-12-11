# Security

## Verified controls (black-box, `npm run test:security`, 14/14 pass)

- Studio pages redirect anonymous visitors to `/login` (4 routes checked).
- Privileged APIs return 401 without a session (booking decision, payment link).
- `/api/ai/knowledge` returns 401 before checking server config (no config leak).
- `/api/super-admin/*` require `x-super-admin-secret` (401 without it).
- Cron requires `Authorization: Bearer $CRON_SECRET`.
- Webhooks reject unsigned/badly-signed payloads (503 when unconfigured, 401/400 on bad signature).
- SQL-injection probes in query filters stay inert; XSS payloads are not reflected raw;
  path traversal probes never return file contents.
- State-changing endpoints reject the wrong HTTP method (405).
- Baseline headers present: `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, restrictive CSP `frame-ancestors`
  (set in `apps/web/next.config.ts`).
- Service-role key absent from client build output (scan of `.next`).

## Known advisory (open)

- `pgpilot_session` is set client-side via `document.cookie` after login, so it
  carries **no `HttpOnly`/`Secure` flags**. It is only a UX/redirect hint — the
  real authorization boundary is server-side session validation in every API
  route — but it should move to an `HttpOnly` cookie set by a route handler.
  Tracked as a follow-up; do not weaken other checks to compensate.

## RLS status

85 public tables; 72 have RLS enabled. The 13 without are listed in
`docs/security/rls_remediation.sql` (draft — **not yet applied**). Until it is
applied, those tables must only be touched through the service role on the
server. Do not enable the draft blindly: review each policy, apply in a
maintenance window, and re-run `supabase/tests/booking_engine.sql` afterwards.

## Authentication & authorization model

- Identity: Supabase Auth (email/password; phone OTP ready for mobile).
- Web: `pgpilot_session` presence checked by `middleware.ts`; every privileged
  API route independently calls `supabase.auth.getUser()` and checks org
  membership/role (`owner`/`manager`) before acting. Forged cookies get 401.
- Authorization in SQL: `decide_booking`, `check_in_booking`,
  `check_out_booking` re-verify the actor belongs to the booking's org inside
  the function, so a valid session from another org cannot act.
- AI: tool arguments are validated; scope (`owner`/`tenant`) comes from the
  session, never from the request; financial tools are only registered for the
  owner scope. Refund/invoice-alteration tools do not exist — payments are only
  created by the booking flow, and AI can never trigger one without explicit
  human action.

## Secrets

Server-only env: `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`,
`RAZORPAY_WEBHOOK_SECRET`, `CRON_SECRET`, `SUPER_ADMIN_SECRET`, `GEMINI_API_KEY`.
None are `NEXT_PUBLIC_`. `.env.example` contains placeholders only.
Keep Razorpay and Gemini keys in the platform secret store, never in git
(`.env*` is git-ignored).

## Reporting

Report vulnerabilities privately to the maintainer; do not open public issues
with exploit details.
