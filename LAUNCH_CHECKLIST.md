# PGPilot Launch Checklist

## 1) Supabase (production)
1. Create/confirm project and set env vars (never commit secrets):
   - Web (`apps/web/.env.local`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `CRON_SECRET`
   - Mobile (`mobile/.env`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
2. Push migrations (from repo root, with Supabase CLI logged in):
   ```bash
   cd /home/vansh/pgpilot
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   Migrations included: `0001_init.sql`, `0002_phase2.sql`, `0003_phase3.sql`, `0004_mobile.sql`, `0005_security_hardening.sql`.
3. Verify RLS: every public table has RLS enabled; policies are property-scoped for authenticated staff/owner. Warden has no DB access to `expenses`/profit data and cannot delete `payments` (owner-only delete). Public listing keeps read-only access to properties/rooms/beds; enquiries accept public insert.
4. Storage buckets (private): `kyc-documents`, `payment-screenshots`. Public: `property-images`. Use signed URLs for private documents.
5. (Recommended before real launch) Wire Supabase Auth users + `profiles` rows (`role`, `property_id`, `tenant_id`) and remove demo anon read policies in `0005` for full tenant isolation.

## 2) Seed demo data (optional, non-production)
```bash
cd /home/vansh/pgpilot/apps/web
npm install
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed-demo.ts
```
Creates "Royal Heritage PG - Agra" (3 floors, 12 rooms, 30 beds, sample tenants/payments/complaints).

## 3) Web deploy (Vercel)
```bash
cd /home/vansh/pgpilot/apps/web
npm install
npm run build
```
Vercel:
1. Import repo, set Root Directory = `apps/web`.
2. Add env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`.
3. Deploy. Confirm `/dashboard`, `/portal/login`, `/pg/[slug]`.
4. Cron (monthly rent generation): configure Vercel Cron to GET `/api/cron/generate-rent` with header `Authorization: Bearer $CRON_SECRET` (or use an external scheduler). Route is idempotent (won't duplicate same tenant+month).

## 4) Mobile Android APK (field testing) / stores
```bash
cd /home/vansh/pgpilot/mobile
npm install
npx expo start            # smoke test
npx tsc --noEmit          # type check
```
EAS:
```bash
npm install -g eas-cli
eas login
eas build:configure
# Android APK (installable directly)
eas build -p android --profile preview
# Production builds
eas build -p android --profile production
eas build -p ios --profile production
```
`eas.json` preview profile outputs APK (`buildType: apk`). Set EAS env vars for `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## 5) Pre-launch smoke test
- New owner: empty states show "add first property/tenant" (no blank/broken charts).
- Owner flow: add property/tenant, mark rent paid, receipt prints, meter reading splits, complaint status updates.
- Warden: cannot see profit/expense totals or delete financial records (UI + DB).
- Tenant portal/mobile: login, see dues, upload payment proof, meal toggle cutoff, complaint submit, notice submit.
- Public listing: `/pg/<slug>` loads, enquiry submits, appears in `/leads`.
- Security: confirm no service-role key in client bundles; private docs use signed URLs.
