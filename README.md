# PGPilot — PG Owner Management Studio & Tenant Platform

**India-first SaaS for Paying Guest (PG) owners, wardens and tenants.** PGPilot replaces WhatsApp groups, paper registers and spreadsheets with one operations platform: a premium owner studio, a self-serve tenant portal, an AI business assistant, a booking/payments engine, and an Expo mobile app — backed by PostgreSQL with row-level security.

> Live web app: **https://pgpilot-indol.vercel.app** · GitHub: **https://github.com/Vansh664-web/pgpilot**

---

## What it does

### 🏢 Owner Studio (`/dashboard`)

| Module | What it covers |
|---|---|
| **Dashboard** | Occupancy, bed matrix, rent collected, move-ins/outs, open complaints, at-a-glance KPIs |
| **Properties & Rooms** | Multi-property portfolio, floors, rooms, bed-level inventory with pricing |
| **Tenants** | Full lifecycle — onboarding, KYC, move-in, notice, move-out, deposit settlements |
| **Bookings & Visits** | Booking requests, visit scheduling, check-in/check-out flows |
| **Finance** | Rent roll, payment recording, electricity splits, receipts, expenses, P&L |
| **Complaints** | Ticket board with priority, assignment, status tracking, resolution history |
| **Utilities** | Meter readings per room, bill splitting, auto-apply to rent |
| **Mess & Meals** | Daily meal preferences, cut-offs, plate counts for the kitchen |
| **Visitors** | Gate register — visitor approval workflow, entry/exit logs |
| **Staff & Tasks** | Team roster, Kanban task board, attendance register, payroll and vendors |
| **Deposits** | Deposit settlement calculator with dues and damages |
| **Announcements** | Draft, publish, pin and target broadcasts by audience |
| **Reports** | Occupancy, P&L, cash flow, outstanding dues with CSV exports |
| **Leads & Enquiries** | Public enquiries pipeline with one-click conversion to tenants |
| **Organization & Access** | Role-based access — Owner, Manager, Warden, Accountant |
| **AI Assistant** | Org-scoped natural-language queries over live Supabase data, with tool traces |
| **Settings** | Property profile, team management, payment gateway setup, billing |

### 🧑‍🎓 Tenant Portal (`/portal`)

My stay, rent dues and payment proof upload, receipts, complaints, documents, visitor passes, announcements, notifications, and support.

### 🔍 Public Marketplace (`/discover`, `/pg/[slug]`)

SEO-first listing pages with server-rendered property details, city and locality landing pages (`/city/[city]`, `/locality/[locality]`), JSON-LD structured data, Open Graph metadata, canonical URLs, `sitemap.xml` and `robots.txt`. Private dashboards are `noindex`.

### 📱 Mobile App (`mobile/`)

Expo SDK 54 + Expo Router + TypeScript app with deep links (`pgpilot://`), push notifications and EAS build profiles.

- **Owner tabs (14):** dashboard, properties, tenants, bookings, finance, complaints, staff, visitors, reports, AI, notifications, profile.
- **Tenant tabs (9):** my stay, rent, receipts, payments (UPI deep link + proof upload), complaints, notifications, documents, visitors, profile.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        Clients                                   │
│  Next.js 15 Web App  ·  Expo Mobile App  ·  Public Marketplace   │
└───────────────┬──────────────────────────────┬───────────────────┘
                │                              │
         Supabase Auth                  REST API Routes
         (JWT sessions)          (bookings, payments, AI, admin)
                │                              │
        ┌───────▼──────────────────────────────▼───────┐
        │        Supabase (PostgreSQL + Storage)       │
        │   Row-Level Security · Org isolation · RPC   │
        │   Booking engine (atomic holds, checkin/out) │
        │   Payment ledger (Razorpay webhooks, idempotency) │
        │   AI knowledge base (pgvector embeddings)    │
        └──────────────────────────────────────────────┘
```

- **Web:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, shadcn-style component system, Recharts, Motion, Sonner.
- **Mobile:** Expo SDK 54, Expo Router, React Native, NativeWind, expo-secure-store, expo-notifications, expo-image-picker.
- **Backend:** Supabase Postgres 15 with RLS; Next.js route handlers for Razorpay orders/verification/refunds/webhooks, booking engine endpoints, Gemini AI chat/search/knowledge, super-admin and cron jobs.
- **AI:** Google Gemini with retrieval over org-scoped data, tool-calling over live database queries, and a deterministic rules-first fallback if the model is unavailable.
- **Payments:** Razorpay orders, signature verification (HMAC SHA-256), webhook idempotency, reconciliation, payment links, refunds.

---

## Repository layout

```
apps/
  web/        Next.js 15 app — marketplace, owner studio, tenant portal, API routes
  api/        NestJS API scaffold (health + auth guard)
  mobile/     Expo / React Native app (also symlinked at /mobile)
mobile/       Expo app root (Expo Router, EAS config, native config)
packages/     shared, validation, database, api-client, ui, config
supabase/     migrations 0001–0015 + booking engine integration tests
tests/        e2e (Playwright), security (HTTP black-box), perf, unit (Vitest)
docs/         architecture, database schema, API spec, security, AI, testing,
              deployment, recovery guide, implementation status
scripts/      RLS verification and cross-org SQL checks
```

---

## Getting started

### Prerequisites

- Node.js 20+, pnpm 9+
- A Supabase project (Postgres + Auth)
- Optional: Gemini API key (AI), Razorpay keys (payments)

### Web

```bash
pnpm install --frozen-lockfile

cp apps/web/.env.example apps/web/.env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
# SUPABASE_SERVICE_ROLE_KEY, and optionally GEMINI_API_KEY / Razorpay keys

pnpm --filter @pgpilot/web dev -- -p 3210   # http://localhost:3210
```

Apply database migrations from `supabase/migrations/` (0001 → 0015) in order via the Supabase SQL editor or CLI.

### Mobile

```bash
cd mobile
cp .env.example .env    # EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY
npm install
npx expo start
```

`mobile/eas.json` defines `development`, `preview` and `production` build profiles; replace the placeholder `eas.projectId` in `app.json` with your own EAS project.

---

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | web (public) | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web (public) | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Admin operations — never expose to client |
| `GEMINI_API_KEY` | server only | AI assistant, embeddings |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | server only | Payment orders, verification, refunds |
| `RAZORPAY_WEBHOOK_SECRET` | server only | Webhook signature verification |
| `NEXT_PUBLIC_APP_URL` | web (public) | Canonical URL / links in metadata |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | mobile | Supabase client config |

`.env*` files are git-ignored. Only `.env.example` templates are committed.

---

## Testing

```bash
npm test               # Vitest unit (33) + Jest API (9)
npm run test:e2e       # Playwright e2e (21 tests) against a production build
npm run test:security  # HTTP black-box security checks (14)
npm run test:perf      # Latency budget across 7 routes
```

Supabase RLS smoke test: `node scripts/verify-rls.mjs`
Booking engine integration test: `supabase/tests/booking_engine.sql` (runs inside a rolled-back transaction).

---

## Security

- **Row-Level Security** on tenant, property, payment and booking tables, scoped by organization and property membership (`is_owner()`, `is_property_member()`).
- **RBAC** enforced at UI, API route and database levels (Owner / Manager / Warden / Accountant / Tenant).
- **Server-side payment verification** — HMAC signature checks + idempotent webhook ledger; client never marks a payment paid.
- **Security headers** — CSP `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy.
- **Private routes** marked `noindex`; secrets remain server-side only.

See [`docs/security.md`](docs/security.md) for the full threat model and advisories.

---

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — system overview
- [`docs/database-schema.md`](docs/database-schema.md) — tables, RLS, migrations
- [`docs/api-specification.md`](docs/api-specification.md) — HTTP routes and auth
- [`docs/security.md`](docs/security.md) — headers, sessions, RLS, advisories
- [`docs/ai-architecture.md`](docs/ai-architecture.md) — retrieval, tools, guardrails
- [`docs/testing.md`](docs/testing.md) — every suite and verified results
- [`docs/deployment.md`](docs/deployment.md) — production deploy
- [`docs/recovery-guide.md`](docs/recovery-guide.md) — restore/rollback runbook
- [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) — done vs pending

---

## Deploying

- **Web (Vercel):** root directory `apps/web`, framework Next.js. Set the server/public environment variables listed above, then deploy.
- **Database:** Supabase — apply migrations 0001–0015 and configure Auth redirect URLs.
- **Mobile (EAS):** `cd mobile && npx eas build --profile production --platform all`.

Full steps: [`docs/deployment.md`](docs/deployment.md).

---

## License

Private — © PGPilot. All rights reserved.
