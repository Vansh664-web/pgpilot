-- PGPilot core schema
create extension if not exists pgcrypto;

-- Enums
do $$ begin
  create type room_type as enum ('single', 'double', 'triple');
exception when duplicate_object then null; end $$;
do $$ begin
  create type bed_status as enum ('vacant', 'occupied', 'notice', 'reserved');
exception when duplicate_object then null; end $$;
do $$ begin
  create type tenant_status as enum ('active', 'on_notice', 'past');
exception when duplicate_object then null; end $$;
do $$ begin
  create type payment_mode as enum ('upi', 'cash', 'bank_transfer');
exception when duplicate_object then null; end $$;
do $$ begin
  create type payment_status as enum ('paid', 'pending', 'overdue', 'partial');
exception when duplicate_object then null; end $$;
do $$ begin
  create type expense_category as enum ('electricity', 'water', 'cook_salary', 'groceries', 'wifi', 'repairs', 'cleaning', 'other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type ticket_status as enum ('open', 'in_progress', 'resolved');
exception when duplicate_object then null; end $$;

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default 'Agra',
  address text,
  created_at timestamptz not null default now()
);

create table if not exists public.floors (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  floor_id uuid not null references public.floors(id) on delete cascade,
  name text not null,
  room_type room_type not null default 'double',
  monthly_rent numeric(10,2) not null default 0,
  security_deposit numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.beds (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  label text not null,
  status bed_status not null default 'vacant',
  monthly_rent numeric(10,2),
  security_deposit numeric(10,2),
  created_at timestamptz not null default now()
);

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  bed_id uuid references public.beds(id) on delete set null,
  full_name text not null,
  phone text,
  email text,
  id_proof_type text default 'Aadhaar',
  id_proof_number text,
  kyc_status text not null default 'pending' check (kyc_status in ('pending','verified','rejected')),
  move_in_date date,
  move_out_date date,
  notice_date date,
  rent_due_day int not null default 1 check (rent_due_day between 1 and 28),
  monthly_rent numeric(10,2) not null default 0,
  security_deposit numeric(10,2) not null default 0,
  status tenant_status not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  month date not null, -- first day of month
  amount_due numeric(10,2) not null default 0,
  amount_paid numeric(10,2) not null default 0,
  status payment_status not null default 'pending',
  mode payment_mode,
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (tenant_id, month)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  category expense_category not null,
  amount numeric(10,2) not null,
  incurred_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_tickets (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  bed_id uuid references public.beds(id) on delete set null,
  tenant_id uuid references public.tenants(id) on delete set null,
  title text not null,
  status ticket_status not null default 'open',
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_floors_property on public.floors(property_id);
create index if not exists idx_rooms_property on public.rooms(property_id);
create index if not exists idx_rooms_floor on public.rooms(floor_id);
create index if not exists idx_beds_room on public.beds(room_id);
create index if not exists idx_beds_property on public.beds(property_id);
create index if not exists idx_tenants_property on public.tenants(property_id);
create index if not exists idx_tenants_bed on public.tenants(bed_id);
create index if not exists idx_payments_property on public.payments(property_id);
create index if not exists idx_payments_tenant_month on public.payments(tenant_id, month);
create index if not exists idx_expenses_property on public.expenses(property_id);
create index if not exists idx_tickets_property on public.maintenance_tickets(property_id);
