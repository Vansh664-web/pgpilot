-- PGPilot core schema (Supabase / Postgres)
-- Run in Supabase SQL editor. Includes core tables, RLS, and storage buckets.

create extension if not exists pgcrypto;

-- Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'owner' check (role in ('owner','warden','tenant')),
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Properties
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  owner_key text,
  name text not null,
  city text not null default '',
  address text not null default '',
  slug text unique,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- Floors / Rooms / Beds
create table if not exists public.floors (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  sort_order int not null default 1
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  floor_id uuid not null references public.floors(id) on delete cascade,
  name text not null,
  sharing_type text not null default 'Double',
  monthly_rent numeric not null default 0
);

create table if not exists public.beds (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  label text not null,
  status text not null default 'vacant' check (status in ('vacant','occupied','notice','reserved')),
  monthly_rent numeric,
  deposit numeric
);

-- Tenants
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  bed_id uuid references public.beds(id) on delete set null,
  full_name text not null,
  phone text,
  move_in_date date,
  move_out_date date,
  notice_date date,
  rent_due_day int default 5,
  monthly_rent numeric not null default 0,
  security_deposit numeric not null default 0,
  status text not null default 'active' check (status in ('active','on_notice','past')),
  kyc_status text not null default 'pending' check (kyc_status in ('pending','verified','rejected'))
);

-- Payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  month date not null,
  amount_due numeric not null default 0,
  amount_paid numeric not null default 0,
  status text not null default 'pending' check (status in ('pending','partial','paid')),
  mode text check (mode in ('upi','cash','bank_transfer')),
  paid_on date,
  transaction_id text,
  created_at timestamptz not null default now(),
  unique (tenant_id, month)
);

-- Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  category text not null,
  amount numeric not null default 0,
  note text,
  date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Helper: ownership by property
create or replace function public.owns_property(pid uuid)
returns boolean language sql stable as $$
  select exists (
    select 1 from public.properties p
    where p.id = pid and (p.owner_id = auth.uid() or p.owner_key = auth.uid()::text)
  );
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.floors enable row level security;
alter table public.rooms enable row level security;
alter table public.beds enable row level security;
alter table public.tenants enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;

-- Profiles: user reads/writes own
drop policy if exists "profiles own" on public.profiles;
create policy "profiles own" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Properties: owner CRUD own
drop policy if exists "properties owner read" on public.properties;
create policy "properties owner read" on public.properties for select to authenticated
  using (owner_id = auth.uid() or owner_key = auth.uid()::text);
drop policy if exists "properties owner write" on public.properties;
create policy "properties owner write" on public.properties for insert to authenticated
  with check (owner_id = auth.uid() or owner_key = auth.uid()::text);
drop policy if exists "properties owner update" on public.properties;
create policy "properties owner update" on public.properties for update to authenticated
  using (owner_id = auth.uid() or owner_key = auth.uid()::text);
drop policy if exists "properties owner delete" on public.properties;
create policy "properties owner delete" on public.properties for delete to authenticated
  using (owner_id = auth.uid() or owner_key = auth.uid()::text);

-- Scoped tables (by property ownership)
drop policy if exists "floors owner" on public.floors;
create policy "floors owner" on public.floors for all to authenticated using (public.owns_property(property_id)) with check (public.owns_property(property_id));
drop policy if exists "rooms owner" on public.rooms;
create policy "rooms owner" on public.rooms for all to authenticated using (public.owns_property(property_id)) with check (public.owns_property(property_id));
drop policy if exists "beds owner" on public.beds;
create policy "beds owner" on public.beds for all to authenticated using (public.owns_property(property_id)) with check (public.owns_property(property_id));
drop policy if exists "tenants owner" on public.tenants;
create policy "tenants owner" on public.tenants for all to authenticated using (public.owns_property(property_id)) with check (public.owns_property(property_id));
drop policy if exists "payments owner" on public.payments;
create policy "payments owner" on public.payments for all to authenticated using (public.owns_property(property_id)) with check (public.owns_property(property_id));
drop policy if exists "expenses owner" on public.expenses;
create policy "expenses owner" on public.expenses for all to authenticated using (public.owns_property(property_id)) with check (public.owns_property(property_id));

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone', coalesce(new.raw_user_meta_data->>'role','owner'))
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
