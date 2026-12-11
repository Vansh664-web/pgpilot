-- Phase 6: SaaS monetization, onboarding, payment links

create table if not exists public.plans (
  id text primary key,
  name text not null,
  price_inr integer not null default 0,
  bed_limit integer, -- null = unlimited
  property_limit integer, -- null = unlimited
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.plans (id,name,price_inr,bed_limit,property_limit,features) values
('starter','Starter',0,15,1,'["1 property","Up to 15 beds","Rent tracking","PDF receipts"]'::jsonb),
('pro','Pro',699,null,3,'["Up to 3 properties","Unlimited beds","Electricity sub-meter splitting","Mess tracker","Warden role","Public PG micro-site"]'::jsonb),
('enterprise','Enterprise',1999,null,null,'["Unlimited properties","Custom branding on receipts","Priority support","Bulk reports"]'::jsonb)
on conflict (id) do update set name=excluded.name, price_inr=excluded.price_inr, bed_limit=excluded.bed_limit, property_limit=excluded.property_limit, features=excluded.features;

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid references public.profiles(id) on delete set null,
  owner_key text not null, -- fallback key (email/phone) when no auth profile
  plan_id text not null references public.plans(id) default 'starter',
  status text not null default 'active' check (status in ('trialing','active','past_due','canceled','expired')),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  razorpay_subscription_id text,
  razorpay_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists subscriptions_owner_key_unique on public.subscriptions(owner_key);

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(provider, event_id)
);

create table if not exists public.owner_payment_settings (
  id uuid primary key default gen_random_uuid(),
  owner_key text not null unique,
  razorpay_key_id text,
  razorpay_key_secret text, -- server-only; never expose to client
  razorpay_webhook_secret text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists is_super_admin boolean not null default false;
alter table public.properties add column if not exists is_verified boolean not null default false;
alter table public.properties add column if not exists owner_key text; -- groups properties by owner for plan limits

alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.webhook_events enable row level security;
alter table public.owner_payment_settings enable row level security;

create policy "plans public read" on public.plans for select using (true);
create policy "subscriptions owner read" on public.subscriptions for select to authenticated using (owner_profile_id = auth.uid() or public.is_owner());
create policy "subscriptions owner insert" on public.subscriptions for insert to authenticated with check (owner_profile_id = auth.uid() or public.is_owner());
create policy "subscriptions owner update" on public.subscriptions for update to authenticated using (owner_profile_id = auth.uid() or public.is_owner());
create policy "super admin manage subscriptions" on public.subscriptions for all to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_super_admin));
create policy "no client webhook_events" on public.webhook_events for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_super_admin));
create policy "owner payment settings own" on public.owner_payment_settings for all to authenticated using (owner_key = auth.uid()::text) with check (owner_key = auth.uid()::text);

-- demo read for current no-auth mode
create policy "anon read subscriptions demo" on public.subscriptions for select using (true);
create policy "anon read plans" on public.plans for select using (true);
