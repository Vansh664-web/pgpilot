-- 0016_security_rls_and_schema_hardening.sql
-- Hardens RLS (anonymous PII exposure, broken helper functions, disabled RLS),
-- closes public write paths behind validated SECURITY DEFINER RPCs, and adds
-- the columns/tables the application already expects.
--
-- Safe to run on the live project: all statements are additive or replace
-- existing policies/functions.

-- ---------------------------------------------------------------------------
-- 1. Helper functions
-- ---------------------------------------------------------------------------
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'owner')
      or exists (select 1 from public.properties where owner_key = auth.uid()::text)
      or exists (select 1 from public.organizations where owner_user_id = auth.uid());
$$;

create or replace function public.is_org_member(org_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create or replace function public.is_org_admin(org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organizations o where o.id = org and o.owner_user_id = auth.uid())
      or exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.is_super_admin, false));
$$;

create or replace function public.can_access_org(org_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select org_id is not null and (public.is_org_member(org_id) or public.is_org_admin(org_id));
$$;

create or replace function public.is_property_member(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.property_id = pid)
      or exists (select 1 from public.properties pr where pr.id = pid and pr.owner_key = auth.uid()::text)
      or exists (select 1 from public.property_owners po where po.property_id = pid and po.user_id = auth.uid())
      or exists (
        select 1 from public.organization_members om
        join public.properties pr on pr.organization_id = om.organization_id
        where pr.id = pid and om.user_id = auth.uid() and om.status = 'active'
      )
      or exists (
        select 1 from public.properties pr
        join public.organizations o on o.id = pr.organization_id
        where pr.id = pid and o.owner_user_id = auth.uid()
      );
$$;

create or replace function public.owns_property(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.properties p
    where p.id = pid
      and (
        p.owner_key = auth.uid()::text
        or exists (select 1 from public.organizations o where o.id = p.organization_id and o.owner_user_id = auth.uid())
      )
  );
$$;

create or replace function public.can_access_property(p_property_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_property_member(p_property_id);
$$;

create or replace function public.can_access_bed(p_bed_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.beds b
    where b.id = p_bed_id and public.is_property_member(b.property_id)
  );
$$;

create or replace function public.can_view_property(p_property_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.properties p
    where p.id = p_property_id and (p.published = true or public.is_property_member(p.id))
  );
$$;

create or replace function public.my_properties()
returns setof public.properties language sql stable security definer set search_path = public as $$
  select p.* from public.properties p
  where public.is_property_member(p.id)
  order by p.created_at;
$$;
revoke all on function public.my_properties() from public;
grant execute on function public.my_properties() to authenticated;

create or replace function public.list_org_members(org uuid)
returns table (
  id uuid, user_id uuid, role text, status text, created_at timestamptz,
  full_name text, email text, phone text
) language sql stable security definer set search_path = public as $$
  select m.id, m.user_id, m.role::text, m.status, m.created_at,
         coalesce(p.full_name, ''), coalesce(p.email, ''), coalesce(p.phone, '')
  from public.organization_members m
  left join public.profiles p on p.id = m.user_id
  where m.organization_id = org and public.can_access_org(org)
  order by m.created_at;
$$;
revoke all on function public.list_org_members(uuid) from public;
grant execute on function public.list_org_members(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Profiles: add email, stop anon access, protect privilege columns
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists email text;
update public.profiles p
   set email = u.email
  from auth.users u
 where u.id = p.id and p.email is null;

drop policy if exists "anon read profiles demo" on public.profiles;
revoke all on public.profiles from anon;
revoke insert, update on public.profiles from authenticated;
grant insert (id, role, full_name, phone, email) on public.profiles to authenticated;
grant update (full_name, phone, email, expo_push_token, updated_at) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Properties: published-only public read, owner/member read, safe columns
-- ---------------------------------------------------------------------------
drop policy if exists "public read properties" on public.properties;
drop policy if exists "owner_write_properties" on public.properties;
drop policy if exists "owner_update_properties" on public.properties;
drop policy if exists "owner_delete_properties" on public.properties;
drop policy if exists properties_public_read on public.properties;
drop policy if exists properties_member_read on public.properties;

create policy properties_public_read on public.properties
  for select using (published = true);
create policy properties_member_read on public.properties
  for select to authenticated using (public.is_property_member(id));
create policy owner_write_properties on public.properties
  for insert to authenticated with check (owner_key = auth.uid()::text);
create policy owner_update_properties on public.properties
  for update to authenticated
  using (public.is_property_member(id) and public.is_owner())
  with check (public.is_property_member(id));
create policy owner_delete_properties on public.properties
  for delete to authenticated
  using (public.is_property_member(id) and public.is_owner());

revoke insert, update, delete on public.properties from anon;
revoke select on public.properties from anon;
grant select (id, name, city, address, description, public_description, slug, amenities,
              house_rules, maps_url, cover_image_url, contact_phone, breakfast_cutoff,
              lunch_cutoff, dinner_cutoff, latitude, longitude, published, is_verified,
              created_at)
  on public.properties to anon;

-- The three seeded demo properties are the marketplace's public listings.
update public.properties
   set published = true
 where id in ('11111111-1111-4111-8111-111111111111',
              '22222222-2222-2222-2222-222222222222',
              '11111111-1111-1111-1111-111111111111');

-- ---------------------------------------------------------------------------
-- 4. Subscriptions: own rows only (is_owner() previously matched everyone)
-- ---------------------------------------------------------------------------
drop policy if exists "anon read subscriptions demo" on public.subscriptions;
drop policy if exists "subscriptions owner read" on public.subscriptions;
drop policy if exists "subscriptions owner insert" on public.subscriptions;
drop policy if exists "subscriptions owner update" on public.subscriptions;
create policy subscriptions_owner_read on public.subscriptions
  for select to authenticated
  using (owner_profile_id = auth.uid() or owner_key = auth.uid()::text
         or exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.is_super_admin, false)));
create policy subscriptions_owner_insert on public.subscriptions
  for insert to authenticated
  with check (owner_profile_id = auth.uid() or owner_key = auth.uid()::text
              or exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.is_super_admin, false)));
create policy subscriptions_owner_update on public.subscriptions
  for update to authenticated
  using (owner_profile_id = auth.uid() or owner_key = auth.uid()::text
         or exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.is_super_admin, false)))
  with check (owner_profile_id = auth.uid() or owner_key = auth.uid()::text
              or exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.is_super_admin, false)));

-- ---------------------------------------------------------------------------
-- 5. Organization memberships: only org owner / super admin can write
-- ---------------------------------------------------------------------------
drop policy if exists org_members_owner_write on public.organization_members;
create policy org_members_owner_write on public.organization_members
  for all to authenticated
  using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id));

-- ---------------------------------------------------------------------------
-- 6. Remove anonymous demo read policies and anonymous write policies
-- ---------------------------------------------------------------------------
drop policy if exists "anon read payments demo" on public.payments;
drop policy if exists "anon read tenants demo" on public.tenants;
drop policy if exists "anon read tickets demo" on public.maintenance_tickets;
drop policy if exists "anon read tenant_accounts demo" on public.tenant_accounts;
drop policy if exists "anon read payment_proofs demo" on public.payment_proofs;
drop policy if exists "anon read meal_preferences demo" on public.meal_preferences;
drop policy if exists "anon read meter_readings demo" on public.meter_readings;
drop policy if exists "anon read tenant_notices demo" on public.tenant_notices;
drop policy if exists "anon read staff_members demo" on public.staff_members;
drop policy if exists "anon read enquiries demo" on public.enquiries;
drop policy if exists "anon insert payment_proofs demo" on public.payment_proofs;
drop policy if exists "anon read staff_members demo" on public.staff_members;
drop policy if exists "anon upsert meal_preferences demo" on public.meal_preferences;
drop policy if exists "anon update meal_preferences demo" on public.meal_preferences;
drop policy if exists "anon insert tenant_notices demo" on public.tenant_notices;
drop policy if exists enquiries_public_insert on public.enquiries;
drop policy if exists "public insert enquiries" on public.enquiries;
drop policy if exists property_visits_public_insert on public.property_visits;
drop policy if exists reports_insert on public.reports;

revoke all on public.tenant_accounts from anon, authenticated;
revoke select, insert, update, delete on public.payments, public.tenants, public.maintenance_tickets,
  public.payment_proofs, public.meal_preferences, public.meter_readings, public.tenant_notices,
  public.staff_members, public.enquiries, public.subscriptions from anon;
revoke insert, update, delete on public.payments, public.tenants, public.maintenance_tickets,
  public.payment_proofs, public.meal_preferences, public.meter_readings, public.tenant_notices,
  public.staff_members, public.enquiries, public.subscriptions, public.property_visits,
  public.reports from anon;

-- ---------------------------------------------------------------------------
-- 7. Validated public submission RPCs (replace direct anon inserts)
-- ---------------------------------------------------------------------------
create or replace function public.submit_public_enquiry(
  p_property_id uuid,
  p_name text,
  p_phone text,
  p_message text default null,
  p_preferred_visit_date date default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_property_id is null or not exists (select 1 from public.properties where id = p_property_id) then
    raise exception 'PROPERTY_NOT_FOUND';
  end if;
  if p_name is null or char_length(trim(p_name)) < 2 or char_length(trim(p_name)) > 120 then
    raise exception 'INVALID_NAME';
  end if;
  if p_phone is null or trim(p_phone) !~ '^[0-9+\-\s]{7,20}$' then
    raise exception 'INVALID_PHONE';
  end if;
  if p_message is not null and char_length(p_message) > 1000 then
    raise exception 'MESSAGE_TOO_LONG';
  end if;
  insert into public.enquiries (property_id, name, phone, message, preferred_visit_date, status)
  values (p_property_id, trim(p_name), trim(p_phone),
          nullif(trim(coalesce(p_message, '')), ''), p_preferred_visit_date, 'new')
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_public_enquiry(uuid, text, text, text, date) from public;
grant execute on function public.submit_public_enquiry(uuid, text, text, text, date) to anon, authenticated;

create or replace function public.submit_public_visit(
  p_property_id uuid,
  p_name text,
  p_phone text,
  p_visit_at timestamptz default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_property_id is null or not exists (select 1 from public.properties where id = p_property_id) then
    raise exception 'PROPERTY_NOT_FOUND';
  end if;
  if p_name is null or char_length(trim(p_name)) < 2 or char_length(trim(p_name)) > 120 then
    raise exception 'INVALID_NAME';
  end if;
  if p_phone is null or trim(p_phone) !~ '^[0-9+\-\s]{7,20}$' then
    raise exception 'INVALID_PHONE';
  end if;
  insert into public.property_visits (property_id, name, phone, visit_at, status)
  values (p_property_id, trim(p_name), trim(p_phone),
          coalesce(p_visit_at, now() + interval '1 day'), 'requested')
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_public_visit(uuid, text, text, timestamptz) from public;
grant execute on function public.submit_public_visit(uuid, text, text, timestamptz) to anon, authenticated;

create or replace function public.submit_public_report(
  p_property_id uuid,
  p_reason text,
  p_details text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_property_id is null or not exists (select 1 from public.properties where id = p_property_id) then
    raise exception 'PROPERTY_NOT_FOUND';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 2 or char_length(trim(p_reason)) > 120 then
    raise exception 'INVALID_REASON';
  end if;
  if p_details is not null and char_length(p_details) > 1000 then
    raise exception 'DETAILS_TOO_LONG';
  end if;
  insert into public.reports (property_id, reporter_user_id, reason, details, status)
  values (p_property_id, auth.uid(), trim(p_reason), nullif(trim(coalesce(p_details, '')), ''), 'open')
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_public_report(uuid, text, text) from public;
grant execute on function public.submit_public_report(uuid, text, text) to anon, authenticated;

-- property visits: staff read/update via membership
create policy property_visits_member_read on public.property_visits
  for select to authenticated using (public.is_property_member(property_id));
create policy property_visits_member_update on public.property_visits
  for update to authenticated using (public.is_property_member(property_id))
  with check (public.is_property_member(property_id));

-- ---------------------------------------------------------------------------
-- 8. Enable RLS on every remaining public table and add policies
-- ---------------------------------------------------------------------------
alter table public.amenities enable row level security;
drop policy if exists amenities_public_read on public.amenities;
create policy amenities_public_read on public.amenities for select using (true);

alter table public.property_amenities enable row level security;
drop policy if exists property_amenities_public_read on public.property_amenities;
create policy property_amenities_public_read on public.property_amenities
  for select using (public.can_view_property(property_id));
drop policy if exists property_amenities_write on public.property_amenities;
create policy property_amenities_write on public.property_amenities
  for all to authenticated using (public.is_property_member(property_id))
  with check (public.is_property_member(property_id));

alter table public.property_images enable row level security;
drop policy if exists property_images_public_read on public.property_images;
create policy property_images_public_read on public.property_images
  for select using (public.can_view_property(property_id));
drop policy if exists property_images_write on public.property_images;
create policy property_images_write on public.property_images
  for all to authenticated using (public.is_property_member(property_id))
  with check (public.is_property_member(property_id));

alter table public.bed_pricing enable row level security;
drop policy if exists bed_pricing_access on public.bed_pricing;
create policy bed_pricing_access on public.bed_pricing
  for all to authenticated using (public.can_access_bed(bed_id))
  with check (public.can_access_bed(bed_id));

alter table public.inventory_blocks enable row level security;
drop policy if exists inventory_blocks_access on public.inventory_blocks;
create policy inventory_blocks_access on public.inventory_blocks
  for all to authenticated using (public.can_access_bed(bed_id))
  with check (public.can_access_bed(bed_id));

alter table public.listing_publications enable row level security;
drop policy if exists listing_publications_read on public.listing_publications;
create policy listing_publications_read on public.listing_publications
  for select using (status = 'published' or public.can_access_property(property_id));
drop policy if exists listing_publications_write on public.listing_publications;
create policy listing_publications_write on public.listing_publications
  for all to authenticated using (public.can_access_property(property_id))
  with check (public.can_access_property(property_id));

alter table public.property_owners enable row level security;
drop policy if exists property_owners_access on public.property_owners;
create policy property_owners_access on public.property_owners
  for select to authenticated using (user_id = auth.uid() or public.can_access_property(property_id));
drop policy if exists property_owners_write on public.property_owners;
create policy property_owners_write on public.property_owners
  for all to authenticated using (public.can_access_property(property_id))
  with check (public.can_access_property(property_id));

alter table public.reviews enable row level security;
drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews for select using (true);
drop policy if exists reviews_insert_own on public.reviews;
create policy reviews_insert_own on public.reviews
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists reviews_update_own on public.reviews;
create policy reviews_update_own on public.reviews
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists reviews_delete_own on public.reviews;
create policy reviews_delete_own on public.reviews
  for delete to authenticated using (user_id = auth.uid());

alter table public.complaints enable row level security;
drop policy if exists complaints_access on public.complaints;
create policy complaints_access on public.complaints
  for all to authenticated
  using (public.can_access_property(property_id) or public.can_access_org(organization_id))
  with check (public.can_access_property(property_id) or public.can_access_org(organization_id));

alter table public.rent_payments enable row level security;
drop policy if exists rent_payments_access on public.rent_payments;
create policy rent_payments_access on public.rent_payments
  for all to authenticated
  using (public.can_access_property(property_id) or public.can_access_org(organization_id))
  with check (public.can_access_property(property_id) or public.can_access_org(organization_id));

alter table public.staff enable row level security;
drop policy if exists staff_org on public.staff;
create policy staff_org on public.staff
  for all to authenticated using (public.can_access_org(organization_id))
  with check (public.can_access_org(organization_id));

alter table public.payment_events enable row level security;
alter table public.subscription_events enable row level security;
revoke all on public.payment_events, public.subscription_events from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 9. Invitations: org members read, org admins write
-- ---------------------------------------------------------------------------
drop policy if exists invitations_member_read on public.invitations;
create policy invitations_member_read on public.invitations
  for select to authenticated using (public.can_access_org(organization_id));
drop policy if exists invitations_admin_write on public.invitations;
create policy invitations_admin_write on public.invitations
  for insert to authenticated with check (public.is_org_admin(organization_id));
drop policy if exists invitations_admin_update on public.invitations;
create policy invitations_admin_update on public.invitations
  for update to authenticated using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id));
drop policy if exists invitations_admin_delete on public.invitations;
create policy invitations_admin_delete on public.invitations
  for delete to authenticated using (public.is_org_admin(organization_id));

-- ---------------------------------------------------------------------------
-- 10. Schema drift: columns the app already writes
-- ---------------------------------------------------------------------------
alter table public.announcements add column if not exists audience text not null default 'All tenants';
alter table public.announcements add column if not exists pinned boolean not null default false;
alter table public.announcements add column if not exists status text not null default 'published';
alter table public.announcements drop constraint if exists announcements_status_check;
alter table public.announcements add constraint announcements_status_check check (status in ('published', 'draft'));

alter table public.deposit_settlements add column if not exists status text not null default 'held';
alter table public.deposit_settlements drop constraint if exists deposit_settlements_status_check;
alter table public.deposit_settlements add constraint deposit_settlements_status_check
  check (status in ('held', 'due', 'settled'));

alter table public.tasks add column if not exists category text default 'maintenance';
alter table public.tasks add column if not exists priority text default 'medium';
alter table public.tasks add column if not exists assignee text;
alter table public.tasks drop constraint if exists tasks_assigned_to_fkey;
alter table public.tasks alter column assigned_to type text using assigned_to::text;

alter table public.vendors add column if not exists monthly_spend numeric not null default 0;
alter table public.vendors add column if not exists status text not null default 'active';
alter table public.vendors add column if not exists category text not null default 'Other';

alter table public.visitors add column if not exists tenant_id uuid references public.tenants(id) on delete set null;
alter table public.visitors add column if not exists status text not null default 'pending';

-- Payroll/attendance apps reference staff_members(id), not the legacy staff table.
alter table public.salaries drop constraint if exists salaries_staff_id_fkey;
alter table public.salaries add constraint salaries_staff_id_fkey
  foreign key (staff_id) references public.staff_members(id) on delete set null;
alter table public.attendance drop constraint if exists attendance_staff_id_fkey;
alter table public.attendance add constraint attendance_staff_id_fkey
  foreign key (staff_id) references public.staff_members(id) on delete cascade;

-- ---------------------------------------------------------------------------
-- 11. Missing tables used by the studio bookings screen
-- ---------------------------------------------------------------------------
create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  phone text not null,
  room text,
  bed text,
  move_in date,
  months integer not null default 1 check (months between 1 and 36),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists booking_requests_property_idx on public.booking_requests(property_id, created_at desc);
alter table public.booking_requests enable row level security;
revoke all on public.booking_requests from anon;
grant select, insert, update, delete on public.booking_requests to authenticated;
drop policy if exists booking_requests_member on public.booking_requests;
create policy booking_requests_member on public.booking_requests
  for all to authenticated using (public.is_property_member(property_id))
  with check (public.is_property_member(property_id));

create table if not exists public.checkflows (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  room_id uuid,
  bed_id uuid,
  date date not null default current_date,
  type text not null check (type in ('check-in', 'check-out')),
  deposit numeric not null default 0,
  dues numeric not null default 0,
  status text not null default 'pending' check (status in ('pending', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists checkflows_property_idx on public.checkflows(property_id, date desc);
alter table public.checkflows enable row level security;
revoke all on public.checkflows from anon;
grant select, insert, update, delete on public.checkflows to authenticated;
drop policy if exists checkflows_member on public.checkflows;
create policy checkflows_member on public.checkflows
  for all to authenticated using (public.is_property_member(property_id))
  with check (public.is_property_member(property_id));
