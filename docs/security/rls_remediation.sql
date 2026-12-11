-- RLS remediation for public tables that currently have row level security disabled.
-- DRAFT: review, then apply manually (Supabase SQL editor or MCP apply_migration).
-- Generated 2026-12-11 for project lnayshhguiljwvkoztzz.
--
-- Excluded on purpose:
--   public.spatial_ref_sys  -> PostGIS system catalogue, leave as is.
--
-- Server routes use the service role key, which bypasses RLS, so enabling the
-- policies below does not change any server-side behaviour. They only constrain
-- the anon / authenticated clients.

-- ---------------------------------------------------------------------------
-- 1. Catalogue / public read-only tables
-- ---------------------------------------------------------------------------
alter table public.amenities enable row level security;
drop policy if exists amenities_read on public.amenities;
create policy amenities_read on public.amenities for select using (true);

alter table public.property_amenities enable row level security;
drop policy if exists property_amenities_read on public.property_amenities;
create policy property_amenities_read on public.property_amenities for select using (true);

alter table public.property_images enable row level security;
drop policy if exists property_images_read on public.property_images;
create policy property_images_read on public.property_images for select using (true);

-- ---------------------------------------------------------------------------
-- 2. Per-user tables
-- ---------------------------------------------------------------------------
alter table public.favourites enable row level security;
drop policy if exists favourites_own on public.favourites;
create policy favourites_own on public.favourites
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter table public.reviews enable row level security;
drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews for select using (true);
drop policy if exists reviews_insert_own on public.reviews;
create policy reviews_insert_own on public.reviews
  for insert to authenticated
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Property scoped through properties.organization_id
-- ---------------------------------------------------------------------------
create or replace function public.can_access_property(p_property_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.properties p
    where p.id = p_property_id and public.can_access_org(p.organization_id)
  );
$$;

alter table public.listing_publications enable row level security;
drop policy if exists listing_publications_read on public.listing_publications;
create policy listing_publications_read on public.listing_publications
  for select using (status = 'published' or public.can_access_property(property_id));
drop policy if exists listing_publications_write on public.listing_publications;
create policy listing_publications_write on public.listing_publications
  for all to authenticated
  using (public.can_access_property(property_id))
  with check (public.can_access_property(property_id));

alter table public.property_owners enable row level security;
drop policy if exists property_owners_access on public.property_owners;
create policy property_owners_access on public.property_owners
  for all to authenticated
  using (public.can_access_property(property_id))
  with check (public.can_access_property(property_id));

-- Public visitors must be able to request a visit from /discover.
alter table public.property_visits enable row level security;
drop policy if exists property_visits_insert_public on public.property_visits;
create policy property_visits_insert_public on public.property_visits
  for insert with check (true);
drop policy if exists property_visits_read_org on public.property_visits;
create policy property_visits_read_org on public.property_visits
  for select to authenticated
  using (public.can_access_property(property_id));

-- ---------------------------------------------------------------------------
-- 4. Bed scoped through beds -> properties.organization_id
-- ---------------------------------------------------------------------------
create or replace function public.can_access_bed(p_bed_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.beds b
    join public.properties p on p.id = b.property_id
    where b.id = p_bed_id and public.can_access_org(p.organization_id)
  );
$$;

alter table public.bed_pricing enable row level security;
drop policy if exists bed_pricing_access on public.bed_pricing;
create policy bed_pricing_access on public.bed_pricing
  for all to authenticated
  using (public.can_access_bed(bed_id))
  with check (public.can_access_bed(bed_id));

alter table public.inventory_blocks enable row level security;
drop policy if exists inventory_blocks_access on public.inventory_blocks;
create policy inventory_blocks_access on public.inventory_blocks
  for all to authenticated
  using (public.can_access_bed(bed_id))
  with check (public.can_access_bed(bed_id));

-- ---------------------------------------------------------------------------
-- 5. Org scoped tables
-- ---------------------------------------------------------------------------
alter table public.complaints enable row level security;
drop policy if exists complaints_org on public.complaints;
create policy complaints_org on public.complaints
  for all to authenticated
  using (public.can_access_org(organization_id))
  with check (public.can_access_org(organization_id));

alter table public.rent_payments enable row level security;
drop policy if exists rent_payments_org on public.rent_payments;
create policy rent_payments_org on public.rent_payments
  for all to authenticated
  using (public.can_access_org(organization_id))
  with check (public.can_access_org(organization_id));

alter table public.staff enable row level security;
drop policy if exists staff_org on public.staff;
create policy staff_org on public.staff
  for all to authenticated
  using (public.can_access_org(organization_id))
  with check (public.can_access_org(organization_id));

-- ---------------------------------------------------------------------------
-- 6. Webhook / billing audit tables: service role only
-- ---------------------------------------------------------------------------
alter table public.payment_events enable row level security;

alter table public.subscription_events enable row level security;

-- ---------------------------------------------------------------------------
-- Verification
-- ---------------------------------------------------------------------------
-- select c.relname, c.relrowsecurity,
--        (select count(*) from pg_policy p where p.polrelid = c.oid) as policies
-- from pg_class c
-- join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
-- order by c.relname;
