-- Phase 4 mobile support
create table if not exists public.profiles (
  id uuid primary key,
  role text check (role in ('owner','warden','tenant')),
  property_id uuid references public.properties(id) on delete set null,
  tenant_id uuid references public.tenants(id) on delete set null,
  full_name text,
  phone text,
  expo_push_token text,
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;
do $$ begin create policy "profiles read own" on public.profiles for select to authenticated using (id = auth.uid()); exception when duplicate_object then null; end $$;
do $$ begin create policy "profiles upsert own" on public.profiles for insert to authenticated with check (id = auth.uid()); exception when duplicate_object then null; end $$;
do $$ begin create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid()); exception when duplicate_object then null; end $$;
-- demo anon access (tighten with auth)
do $$ begin create policy "anon read profiles" on public.profiles for select using (true); exception when duplicate_object then null; end $$;
do $$ begin create policy "anon write profiles" on public.profiles for all using (true) with check (true); exception when duplicate_object then null; end $$;

-- storage bucket for complaint photos (run in dashboard if needed)
-- insert into storage.buckets (id, name, public) values ('complaint-photos', 'complaint-photos', true) on conflict do nothing;
