# PGPilot

India-first PG management SaaS + accommodation marketplace.

## Monorepo (pnpm + Turborepo)

- `apps/web` — Next.js owner/public web app
- `apps/api` — NestJS API (scaffold)
- `apps/mobile` — Expo mobile app (existing scaffold)
- `packages/*` — shared, validation, database, api-client, ui, config
- `supabase/` — SQL migrations/schema
- `docs/` — project docs/status

## Local dev
Dependencies are locked by `pnpm-lock.yaml` — install from the repo root:
```bash
pnpm install --frozen-lockfile
pnpm dev:web          # web on http://localhost:3000
pnpm dev              # web + api via turbo
```

Run the web app on port 3210 (the port used by the docs and env examples):
```bash
pnpm --filter @pgpilot/web dev -- -p 3210
```

## Important
- Do not expose `SUPABASE_SERVICE_ROLE_KEY` to client/mobile.
- Apply `supabase/schema.sql` / migrations to Supabase before production use.
- GitHub push only when requested.
