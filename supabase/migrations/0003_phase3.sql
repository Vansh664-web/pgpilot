-- Phase 3: portal, mess, public listing, leads

alter table public.properties add column if not exists slug text unique;
alter table public.properties add column if not exists public_description text;
alter table public.properties add column if not exists amenities text[] not null default '{}';
alter table public.properties add column if not exists house_rules text;
alter table public.properties add column if not exists maps_url text;
alter table public.properties add column if not exists cover_image_url text;
alter table public.properties add column if not exists contact_phone text;
alter table public.properties add column if not exists breakfast_cutoff time not null default '09:00';
alter table public.properties add column if not exists lunch_cutoff time not null default '13:00';
alter table public.properties add column if not exists dinner_cutoff time not null default '16:00';

alter table public.tenants add column if not exists father_name text;
alter table public.tenants add column if not exists permanent_address text;
alter table public.tenants add column if not exists aadhaar_number text;
alter table public.tenants add column if not exists agreement_url text;

create table if not exists public.tenant_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade unique,
  property_id uuid not null references public.properties(id) on delete cascade,
  phone text not null,
  pin text not null default '1234',
  auth_user_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  month date not null,
  amount numeric(10,2) not null default 0,
  utr text,
  screenshot_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.meal_preferences (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  date date not null default current_date,
  breakfast boolean not null default true,
  lunch boolean not null default true,
  dinner boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (tenant_id, date)
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  phone text not null,
  message text,
  preferred_visit_date date,
  status text not null default 'new' check (status in ('new','contacted','converted','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_notices (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  preferred_move_out_date date not null,
  message text,
  status text not null default 'pending' check (status in ('pending','acknowledged')),
  created_at timestamptz not null default now()
);

alter table public.tenant_accounts enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.meal_preferences enable row level security;
alter table public.enquiries enable row level security;
alter table public.tenant_notices enable row level security;

-- Public read for public listing/enquiries insert
do $$ begin create policy "public read properties listing" on public.properties for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "public insert enquiries" on public.enquiries for insert with check (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "public read enquiries" on public.enquiries for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "public write enquiries" on public.enquiries for update using (true) with check (true); exception when duplicate_object then null; end $$;

-- Demo anon policies (app enforces tenant isolation). Real tenant isolation below.
do $$ begin create policy "anon read tenant_accounts" on public.tenant_accounts for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon write tenant_accounts" on public.tenant_accounts for all using (true) with check (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon read payment_proofs" on public.payment_proofs for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon write payment_proofs" on public.payment_proofs for all using (true) with check (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon read meal_preferences" on public.meal_preferences for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon write meal_preferences" on public.meal_preferences for all using (true) with check (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon read tenant_notices" on public.tenant_notices for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon write tenant_notices" on public.tenant_notices for all using (true) with check (true); exception when duplicate_object then null; end $$;

-- Strict RLS for authenticated tenant users (when Supabase Auth is connected)
do $$ begin create policy "tenant read own account" on public.tenant_accounts for select to authenticated using (auth_user_id = auth.uid()); exception when duplicate_object then null; end $$;
do $$ begin create policy "tenant read own payment proofs" on public.payment_proofs for select to authenticated using (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())); exception when duplicate_object then null; end $$;
do $$ begin create policy "tenant insert own payment proofs" on public.payment_proofs for insert to authenticated with check (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())); exception when duplicate_object then null; end $$;
do $$ begin create policy "tenant read own meal prefs" on public.meal_preferences for select to authenticated using (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())); exception when duplicate_object then null; end $$;
do $$ begin create policy "tenant write own meal prefs" on public.meal_preferences for all to authenticated using (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())) with check (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())); exception when duplicate_object then null; end $$;
do $$ begin create policy "tenant read own notices" on public.tenant_notices for select to authenticated using (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())); exception when duplicate_object then null; end $$;
do $$ begin create policy "tenant insert own notices" on public.tenant_notices for insert to authenticated with check (tenant_id in (select tenant_id from public.tenant_accounts where auth_user_id = auth.uid())); exception when duplicate_object then null; end $$;

create index if not exists idx_tenant_accounts_tenant on public.tenant_accounts(tenant_id);
create index if not exists idx_tenant_accounts_phone on public.tenant_accounts(phone);
create index if not exists idx_payment_proofs_tenant on public.payment_proofs(tenant_id);
create index if not exists idx_meal_preferences_tenant_date on public.meal_preferences(tenant_id, date);
create index if not exists idx_enquiries_property on public.enquiries(property_id);
create index if not exists idx_tenant_notices_tenant on public.tenant_notices(tenant_id);

-- Seed public listing data
update public.properties set
  slug='sunrise-boys-pg-agra',
  public_description='Clean, secure boys PG near Dayalbagh with home-style food, fast Wi-Fi and walking distance to colleges and coaching hubs.',
  amenities=array['Wi-Fi','Home food','Power backup','CCTV','Laundry','RO water','Housekeeping','Parking'],
  house_rules='Gate closes at 10:30 PM. No loud music after 10 PM. Guests allowed in common area only with prior notice. Keep rooms clean.',
  maps_url='https://maps.google.com/?q=Dayalbagh+Agra',
  cover_image_url='https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
  contact_phone='+91 98765 00001'
where id='11111111-1111-1111-1111-111111111111';

update public.properties set
  slug='metro-view-girls-pg-agra',
  public_description='Safe and comfortable girls PG in Sanjay Place with furnished rooms, home food and 24x7 security.',
  amenities=array['Wi-Fi','Home food','Power backup','CCTV','Laundry','RO water','Women-only','Study desk'],
  house_rules='Gate closes at 9:30 PM. Visitors in common area only. No outside appliances without approval.',
  maps_url='https://maps.google.com/?q=Sanjay+Place+Agra',
  cover_image_url='https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80',
  contact_phone='+91 98765 00001'
where id='22222222-2222-2222-2222-222222222222';

-- Tenant accounts for demo
insert into public.tenant_accounts (id, tenant_id, property_id, phone, pin) values
('70000001-0000-0000-0000-000000000001','10000001-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','+91 98765 43210','1234'),
('70000001-0000-0000-0000-000000000002','10000001-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','+91 91234 56789','1234'),
('70000001-0000-0000-0000-000000000003','10000001-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','+91 90123 45678','1234'),
('70000002-0000-0000-0000-000000000001','10000002-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','+91 97654 32109','1234')
on conflict (tenant_id) do nothing;

-- Tenant KYC/agreement demo
update public.tenants set father_name='Mr. Rajesh Sharma', permanent_address='Dayalbagh, Agra, UP', aadhaar_number='XXXX-XXXX-4821', agreement_url='https://example.com/agreement/rahul.pdf' where id='10000001-0000-0000-0000-000000000001';
update public.tenants set father_name='Mr. Sunil Verma', permanent_address='Khandari, Agra, UP', aadhaar_number='XXXX-XXXX-1134' where id='10000001-0000-0000-0000-000000000002';
update public.tenants set father_name='Mr. Manoj Yadav', permanent_address='Sikandra, Agra, UP', aadhaar_number='XXXX-XXXX-9910' where id='10000001-0000-0000-0000-000000000004';
