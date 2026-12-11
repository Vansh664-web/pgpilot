-- Phase 2 extensions

-- utility meter readings
create table if not exists public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  month date not null,
  previous_reading numeric(10,2) not null default 0,
  current_reading numeric(10,2) not null default 0,
  rate_per_unit numeric(10,2) not null default 8,
  units numeric(10,2) not null default 0,
  total_amount numeric(10,2) not null default 0,
  split_count int not null default 1,
  per_tenant_amount numeric(10,2) not null default 0,
  applied_to_rent boolean not null default false,
  created_at timestamptz not null default now(),
  unique (room_id, month)
);

-- deposit settlements
create table if not exists public.deposit_settlements (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  bed_id uuid references public.beds(id) on delete set null,
  move_out_date date not null default current_date,
  notice_given boolean not null default true,
  security_deposit numeric(10,2) not null default 0,
  unpaid_rent numeric(10,2) not null default 0,
  unpaid_electricity numeric(10,2) not null default 0,
  damage_deduction numeric(10,2) not null default 0,
  refund_amount numeric(10,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

-- staff roles
create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete cascade,
  name text not null,
  phone text,
  role text not null check (role in ('owner','warden')),
  pin text,
  created_at timestamptz not null default now()
);

-- extend properties
alter table public.properties add column if not exists owner_upi_id text;
alter table public.properties add column if not exists owner_name text;
alter table public.properties add column if not exists owner_pan text;
alter table public.properties add column if not exists receipt_prefix text;

-- extend maintenance tickets for complaints
alter table public.maintenance_tickets add column if not exists category text not null default 'other';
alter table public.maintenance_tickets add column if not exists assigned_to text;
alter table public.maintenance_tickets add column if not exists notes text;
alter table public.maintenance_tickets add column if not exists reported_at timestamptz not null default now();

-- extend payments for receipt/utility breakup
alter table public.payments add column if not exists electricity_amount numeric(10,2) not null default 0;
alter table public.payments add column if not exists receipt_number text;
alter table public.payments add column if not exists transaction_id text;

-- extend expenses enum value for refunds
do $$ begin
  alter type expense_category add value if not exists 'deposit_refund';
exception when duplicate_object then null; end $$;

-- RLS
alter table public.meter_readings enable row level security;
alter table public.deposit_settlements enable row level security;
alter table public.staff_members enable row level security;
create policy "public read meter_readings" on public.meter_readings for select using (true);
create policy "public write meter_readings" on public.meter_readings for all using (true) with check (true);
create policy "public read deposit_settlements" on public.deposit_settlements for select using (true);
create policy "public write deposit_settlements" on public.deposit_settlements for all using (true) with check (true);
create policy "public read staff_members" on public.staff_members for select using (true);
create policy "public write staff_members" on public.staff_members for all using (true) with check (true);

create index if not exists idx_meter_readings_property on public.meter_readings(property_id);
create index if not exists idx_meter_readings_room_month on public.meter_readings(room_id, month);
create index if not exists idx_settlements_property on public.deposit_settlements(property_id);
create index if not exists idx_settlements_tenant on public.deposit_settlements(tenant_id);

-- seed owner details + staff
update public.properties set owner_upi_id = 'vansh.pgp@oksbi', owner_name = 'Vansh Agarwal', owner_pan = 'AGRPV1234F', receipt_prefix = 'SUN' where id = '11111111-1111-1111-1111-111111111111';
update public.properties set owner_upi_id = 'vansh.pgp@oksbi', owner_name = 'Vansh Agarwal', owner_pan = 'AGRPV1234F', receipt_prefix = 'MVP' where id = '22222222-2222-2222-2222-222222222222';

insert into public.staff_members (id, property_id, name, phone, role, pin) values
('s0000001-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Vansh Agarwal','+91 98765 00001','owner','1234'),
('s0000001-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','Ramesh Kumar','+91 98765 00002','warden','0000')
on conflict (id) do nothing;
