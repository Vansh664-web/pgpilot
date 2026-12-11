-- PGPilot target architecture (additive, non-destructive)
-- Extensions
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";
create extension if not exists pg_trgm;
-- postgis/pgvector may not be enabled on all plans; attempt safely
do $$ begin create extension if not exists postgis; exception when others then raise notice 'postgis not available: %', sqlerrm; end $$;
do $$ begin create extension if not exists vector; exception when others then raise notice 'pgvector not available: %', sqlerrm; end $$;

-- Enums (idempotent)
do $$ begin create type public.org_role as enum ('super_admin','owner','property_manager','accountant','receptionist','maintenance_staff','tenant','marketplace_visitor'); exception when duplicate_object then null; end $$;
do $$ begin create type public.booking_status as enum ('pending','approved','rejected','cancelled','confirmed','completed'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_status as enum ('pending','paid','failed','refunded','partial'); exception when duplicate_object then null; end $$;
do $$ begin create type public.complaint_status as enum ('open','in_progress','resolved','closed'); exception when duplicate_object then null; end $$;

-- IDENTITY
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  owner_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null default 'owner',
  status text not null default 'active' check (status in ('active','invited','suspended')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table if not exists public.member_permissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  member_id uuid not null references public.organization_members(id) on delete cascade,
  permission text not null,
  created_at timestamptz not null default now(),
  unique (member_id, permission)
);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role public.org_role not null default 'property_manager',
  token text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- SAAS
create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.subscriptions(id) on delete cascade,
  provider text not null default 'razorpay',
  event_type text not null,
  provider_event_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

-- PROPERTY extensions
alter table public.properties add column if not exists organization_id uuid references public.organizations(id) on delete set null;
alter table public.properties add column if not exists description text;
alter table public.properties add column if not exists latitude numeric;
alter table public.properties add column if not exists longitude numeric;
alter table public.properties add column if not exists published boolean not null default false;

create table if not exists public.property_owners (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner',
  created_at timestamptz not null default now(),
  unique(property_id, user_id)
);

create table if not exists public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  url text not null,
  is_cover boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.amenities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  icon text,
  created_at timestamptz not null default now()
);

create table if not exists public.property_amenities (
  property_id uuid not null references public.properties(id) on delete cascade,
  amenity_id uuid not null references public.amenities(id) on delete cascade,
  primary key (property_id, amenity_id)
);

create table if not exists public.bed_pricing (
  id uuid primary key default gen_random_uuid(),
  bed_id uuid not null references public.beds(id) on delete cascade,
  monthly_rent numeric(12,2) not null,
  deposit numeric(12,2) not null default 0,
  effective_from date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_blocks (
  id uuid primary key default gen_random_uuid(),
  bed_id uuid not null references public.beds(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint inventory_blocks_dates check (ends_on >= starts_on)
);

create table if not exists public.listing_publications (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','published','paused')),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- TENANTS / BOOKINGS
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  property_id uuid not null references public.properties(id) on delete cascade,
  bed_id uuid references public.beds(id) on delete set null,
  tenant_user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  phone text,
  status public.booking_status not null default 'pending',
  move_in_date date,
  move_out_date date,
  monthly_rent numeric(12,2),
  deposit numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.booking_beds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  bed_id uuid not null references public.beds(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(booking_id, bed_id)
);

create table if not exists public.stays (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete set null,
  property_id uuid not null references public.properties(id) on delete cascade,
  bed_id uuid not null references public.beds(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  start_date date not null,
  end_date date,
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  created_at timestamptz not null default now()
);

-- prevent overlapping active/confirmed stays per bed
create unique index if not exists stays_one_active_bed_idx on public.stays(bed_id) where status='active' and end_date is null;

create table if not exists public.agreements (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  stay_id uuid references public.stays(id) on delete set null,
  document_url text,
  status text not null default 'draft' check (status in ('draft','signed','expired')),
  signed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.deposit_ledger (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  amount numeric(12,2) not null,
  entry_type text not null check (entry_type in ('collected','adjusted','refunded')),
  note text,
  created_at timestamptz not null default now()
);

-- MARKETPLACE
create table if not exists public.property_visits (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  phone text,
  visit_at timestamptz,
  status text not null default 'requested' check (status in ('requested','confirmed','completed','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, property_id)
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- FINANCE
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  invoice_number text unique,
  month date,
  amount_due numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  status text not null default 'due' check (status in ('due','partial','paid','void')),
  due_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  label text not null,
  amount numeric(12,2) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  payment_id uuid,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(provider, provider_event_id)
);

-- OPERATIONS / COMMUNICATION / AI / SECURITY (minimum viable tables)
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  name text not null,
  phone text,
  role text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  title text,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system','tool')),
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  title text not null,
  source text,
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  chunk_text text not null,
  created_at timestamptz not null default now()
);

-- add embedding column only if vector extension exists
do $$ begin
  if exists (select 1 from pg_extension where extname='vector') then
    execute 'alter table public.knowledge_chunks add column if not exists embedding vector(768)';
  end if;
end $$;

-- Indexes
create index if not exists org_members_org_idx on public.organization_members(organization_id);
create index if not exists org_members_user_idx on public.organization_members(user_id);
create index if not exists properties_org_idx on public.properties(organization_id);
create index if not exists bookings_property_idx on public.bookings(property_id);
create index if not exists bookings_status_idx on public.bookings(status);
create index if not exists stays_bed_idx on public.stays(bed_id);
create index if not exists invoices_property_idx on public.invoices(property_id);
create index if not exists payment_events_provider_idx on public.payment_events(provider, provider_event_id);
create index if not exists audit_logs_org_idx on public.audit_logs(organization_id);
