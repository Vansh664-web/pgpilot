# Deployment

## Prerequisites

- Node 20+ and pnpm 9 (`corepack enable` or `npm i -g pnpm@9.15.4`)
- A Supabase project with migrations applied (see below)
- Razorpay account + webhook secret, Gemini API key (optional — app degrades to demo mode)

## Environment

Copy `apps/web/.env.example` → `apps/web/.env.local` (dev) or configure the
same keys in your hosting env (prod). Server-only keys
(`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
`CRON_SECRET`, `SUPER_ADMIN_SECRET`, `GEMINI_API_KEY`) must never be exposed to
the browser. `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are
public by design.

## Database setup

```bash
psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql   # ... through 0015 in order
```

Or use the Supabase SQL editor / MCP `apply_migration` per file, in filename
order. Then verify:

```bash
# booking engine lifecycle (rolls back; leaves no data)
psql "$DATABASE_URL" -f supabase/tests/booking_engine.sql
```

All rows should report `ok = t`.

## Build & run (production)

```bash
pnpm install --frozen-lockfile
pnpm --filter @pgpilot/web build
pnpm --filter @pgpilot/web start -- -p 3210     # or PORT env
```

On 6 GB RAM machines do **not** run `next dev` and a production build at the
same time — builds can get OOM-killed. Build with the dev server stopped.

## Scheduled jobs

- `POST /api/cron/generate-rent` with `Authorization: Bearer $CRON_SECRET` — monthly rent invoices.
- `POST /api/bookings/expire` with the same secret — release expired holds.

Wire both to your platform's cron (e.g. Vercel Cron, GitHub Actions schedule,
systemd timer). Example GitHub Action:

```yaml
- cron: "15 3 * * *"
  run: curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/generate-rent
```

## Webhooks

Point Razorpay's webhook at `https://<domain>/api/webhooks/razorpay`
(`payment.captured`, `payment.failed`, `refund.processed`). Set the webhook
secret to `RAZORPAY_WEBHOOK_SECRET`. Events are deduplicated by provider event
id in `webhook_events`.

## Rollback

Migrations are forward-only; to roll back a schema change, write a new
migration. App rollback is a redeploy of the previous commit/image. See
`docs/recovery-guide.md`.
