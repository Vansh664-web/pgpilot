# PGPilot

India-first PG management SaaS + accommodation marketplace.

## Monorepo (pnpm + Turborepo)

- `apps/web` — Next.js owner/public web app
- `apps/api` — NestJS API (scaffold)
- `apps/mobile` — Expo mobile app (existing scaffold)
- `packages/*` — shared, validation, database, api-client, ui, config
- `supabase/` — SQL migrations/schema
- `docs/` — project docs/status

## Current local dev (web)
```bash
cd apps/web
npm install
npm run dev -- -p 3210
```

## Planned workspace dev
```bash
pnpm install
pnpm dev
```

## Important
- Do not expose `SUPABASE_SERVICE_ROLE_KEY` to client/mobile.
- Apply `supabase/schema.sql` / migrations to Supabase before production use.
- GitHub push only when requested.
