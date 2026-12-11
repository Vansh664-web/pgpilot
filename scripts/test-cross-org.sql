-- Cross-org isolation smoke tests (run in Supabase SQL editor as authenticated contexts)
-- 1) As user A, insert org/property; as user B, select should return 0 rows.
-- This script verifies policies exist and deny-by-default for anon.

-- anon should see nothing from protected tables
set local role anon;
select count(*) as bookings_visible_to_anon from public.bookings;
select count(*) as invoices_visible_to_anon from public.invoices;
select count(*) as tenants_visible_to_anon from public.tenants;
reset role;

-- verify RLS enabled
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname='public'
and tablename in ('organizations','organization_members','bookings','invoices','payments','tenants','complaints','conversations','messages','support_tickets','admin_actions','webhook_events')
order by tablename;

-- verify overlap constraint exists
select conname, contype from pg_constraint where conname in ('stays_no_overlap','bookings_no_overlap');

-- verify unique webhook/provider indexes
select indexname from pg_indexes where schemaname='public' and indexname in ('payments_transaction_uidx','payments_provider_txn_uidx','payments_provider_payment_uidx','webhook_events_provider_event_id_key');
