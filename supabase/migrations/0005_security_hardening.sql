-- Phase 5: security hardening
-- NOTE: App currently uses anon key for demo flows. This migration adds strict authenticated
-- multi-tenant policies and removes unsafe public write policies. For full production,
-- wire Supabase Auth and remove remaining anon demo-read policies.

create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.my_property_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select property_id from public.profiles where id = auth.uid() and property_id is not null
  union
  select property_id from public.staff_members where auth_user_id = auth.uid()
$$;

create or replace function public.is_property_member(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.property_id = pid)
      or exists (select 1 from public.staff_members s where s.auth_user_id = auth.uid() and s.property_id = pid)
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'owner')
$$;

create or replace function public.is_warden()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'warden')
$$;

-- Drop overly permissive public write policies
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname='public' and policyname in (
    'public write beds','public write deposit_settlements','public write expenses','public write floors',
    'public write meter_readings','public write payments','public write properties','public write rooms',
    'public write staff_members','public write tenants','public write tickets','anon write meal_preferences',
    'anon write payment_proofs','anon write tenant_accounts','anon write tenant_notices','anon write profiles',
    'public write enquiries'
  ) loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Properties: public can read listing fields; only owner member can write
drop policy if exists "public read properties" on public.properties;
create policy "public read properties" on public.properties for select using (true);
create policy "owner write properties" on public.properties for all to authenticated
  using (public.is_property_member(id) and public.is_owner())
  with check (public.is_property_member(id) and public.is_owner());

-- Rooms/floors/beds: public read (for listing), staff write
drop policy if exists "public read rooms" on public.rooms;
create policy "public read rooms" on public.rooms for select using (true);
create policy "staff write rooms" on public.rooms for all to authenticated
  using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));

drop policy if exists "public read floors" on public.floors;
create policy "public read floors" on public.floors for select using (true);
create policy "staff write floors" on public.floors for all to authenticated
  using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));

drop policy if exists "public read beds" on public.beds;
create policy "public read beds" on public.beds for select using (true);
create policy "staff write beds" on public.beds for all to authenticated
  using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));

-- Tenants: staff can read/write within property
drop policy if exists "public read tenants" on public.tenants;
create policy "staff read tenants" on public.tenants for select to authenticated using (public.is_property_member(property_id));
create policy "staff insert tenants" on public.tenants for insert to authenticated with check (public.is_property_member(property_id));
create policy "staff update tenants" on public.tenants for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));
create policy "owner delete tenants" on public.tenants for delete to authenticated using (public.is_property_member(property_id) and public.is_owner());
-- demo anon read (remove in full prod)
create policy "anon read tenants demo" on public.tenants for select using (true);

-- Payments: staff can read/insert/update, only owner can delete
drop policy if exists "public read payments" on public.payments;
create policy "staff read payments" on public.payments for select to authenticated using (public.is_property_member(property_id));
create policy "staff insert payments" on public.payments for insert to authenticated with check (public.is_property_member(property_id));
create policy "staff update payments" on public.payments for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));
create policy "owner delete payments" on public.payments for delete to authenticated using (public.is_property_member(property_id) and public.is_owner());
create policy "anon read payments demo" on public.payments for select using (true);

-- Expenses: owner only (warden cannot see profit/expense analytics or delete)
drop policy if exists "public read expenses" on public.expenses;
create policy "owner read expenses" on public.expenses for select to authenticated using (public.is_property_member(property_id) and public.is_owner());
create policy "owner insert expenses" on public.expenses for insert to authenticated with check (public.is_property_member(property_id) and public.is_owner());
create policy "owner update expenses" on public.expenses for update to authenticated using (public.is_property_member(property_id) and public.is_owner()) with check (public.is_property_member(property_id) and public.is_owner());
create policy "owner delete expenses" on public.expenses for delete to authenticated using (public.is_property_member(property_id) and public.is_owner());

-- Meter readings: staff read/write, owner delete
drop policy if exists "public read meter_readings" on public.meter_readings;
create policy "staff read meter_readings" on public.meter_readings for select to authenticated using (public.is_property_member(property_id));
create policy "staff insert meter_readings" on public.meter_readings for insert to authenticated with check (public.is_property_member(property_id));
create policy "staff update meter_readings" on public.meter_readings for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));
create policy "owner delete meter_readings" on public.meter_readings for delete to authenticated using (public.is_property_member(property_id) and public.is_owner());
create policy "anon read meter_readings demo" on public.meter_readings for select using (true);

-- Deposit settlements: owner only
drop policy if exists "public read deposit_settlements" on public.deposit_settlements;
create policy "owner manage deposit_settlements" on public.deposit_settlements for all to authenticated
  using (public.is_property_member(property_id) and public.is_owner())
  with check (public.is_property_member(property_id) and public.is_owner());

-- Complaints: staff manage; tenant can insert/read own
drop policy if exists "public read tickets" on public.maintenance_tickets;
create policy "staff read tickets" on public.maintenance_tickets for select to authenticated using (public.is_property_member(property_id));
create policy "staff insert tickets" on public.maintenance_tickets for insert to authenticated with check (public.is_property_member(property_id));
create policy "staff update tickets" on public.maintenance_tickets for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));
create policy "owner delete tickets" on public.maintenance_tickets for delete to authenticated using (public.is_property_member(property_id) and public.is_owner());
create policy "anon read tickets demo" on public.maintenance_tickets for select using (true);

-- Enquiries: public insert, staff read/update
drop policy if exists "public read enquiries" on public.enquiries;
drop policy if exists "public insert enquiries" on public.enquiries;
create policy "public insert enquiries" on public.enquiries for insert with check (true);
create policy "staff read enquiries" on public.enquiries for select to authenticated using (public.is_property_member(property_id));
create policy "staff update enquiries" on public.enquiries for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));
create policy "anon read enquiries demo" on public.enquiries for select using (true);

-- Meal prefs: tenant own via auth, staff read. Keep anon demo for current portal.
drop policy if exists "anon read meal_preferences" on public.meal_preferences;
create policy "anon read meal_preferences demo" on public.meal_preferences for select using (true);
create policy "anon upsert meal_preferences demo" on public.meal_preferences for insert with check (true);
create policy "anon update meal_preferences demo" on public.meal_preferences for update using (true) with check (true);
create policy "staff read meal_preferences" on public.meal_preferences for select to authenticated using (public.is_property_member(property_id));

-- Payment proofs: tenant own via auth, staff manage. Keep anon demo.
drop policy if exists "anon read payment_proofs" on public.payment_proofs;
create policy "anon read payment_proofs demo" on public.payment_proofs for select using (true);
create policy "anon insert payment_proofs demo" on public.payment_proofs for insert with check (true);
create policy "staff read payment_proofs" on public.payment_proofs for select to authenticated using (public.is_property_member(property_id));
create policy "staff update payment_proofs" on public.payment_proofs for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));
create policy "owner delete payment_proofs" on public.payment_proofs for delete to authenticated using (public.is_property_member(property_id) and public.is_owner());

-- Tenant notices: tenant insert own, staff read/update. Keep anon demo.
drop policy if exists "anon read tenant_notices" on public.tenant_notices;
create policy "anon read tenant_notices demo" on public.tenant_notices for select using (true);
create policy "anon insert tenant_notices demo" on public.tenant_notices for insert with check (true);
create policy "staff read tenant_notices" on public.tenant_notices for select to authenticated using (public.is_property_member(property_id));
create policy "staff update tenant_notices" on public.tenant_notices for update to authenticated using (public.is_property_member(property_id)) with check (public.is_property_member(property_id));

-- Tenant accounts: owner manages, tenant reads own; anon read for demo login
drop policy if exists "anon read tenant_accounts" on public.tenant_accounts;
create policy "anon read tenant_accounts demo" on public.tenant_accounts for select using (true);
create policy "owner manage tenant_accounts" on public.tenant_accounts for all to authenticated
  using (public.is_property_member(property_id) and public.is_owner())
  with check (public.is_property_member(property_id) and public.is_owner());

-- Profiles
drop policy if exists "anon read profiles" on public.profiles;
create policy "anon read profiles demo" on public.profiles for select using (true);

-- Staff members
drop policy if exists "public read staff_members" on public.staff_members;
create policy "staff read staff_members" on public.staff_members for select to authenticated using (public.is_property_member(property_id));
create policy "owner manage staff_members" on public.staff_members for all to authenticated
  using (public.is_property_member(property_id) and public.is_owner())
  with check (public.is_property_member(property_id) and public.is_owner());
create policy "anon read staff_members demo" on public.staff_members for select using (true);

-- Storage: make KYC/payment docs private, listing images public
insert into storage.buckets (id, name, public)
values ('kyc-documents','kyc-documents', false), ('payment-screenshots','payment-screenshots', false), ('property-images','property-images', true)
on conflict (id) do update set public = excluded.public;

-- storage policies (idempotent)
do $$ begin
  create policy "Public read property images" on storage.objects for select using (bucket_id = 'property-images');
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Auth upload property images" on storage.objects for insert to authenticated with check (bucket_id = 'property-images');
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Auth read kyc documents" on storage.objects for select to authenticated using (bucket_id = 'kyc-documents');
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Auth upload kyc documents" on storage.objects for insert to authenticated with check (bucket_id = 'kyc-documents');
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Auth read payment screenshots" on storage.objects for select to authenticated using (bucket_id = 'payment-screenshots');
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "Auth upload payment screenshots" on storage.objects for insert to authenticated with check (bucket_id = 'payment-screenshots');
exception when duplicate_object then null; end $$;
