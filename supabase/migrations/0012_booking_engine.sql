-- PART 10: Marketplace + booking engine
-- Atomic inventory handling: row locks, reservations with expiry, idempotency.

alter table public.bookings
  add column if not exists idempotency_key text,
  add column if not exists reservation_expires_at timestamptz,
  add column if not exists payment_status public.payment_status not null default 'pending',
  add column if not exists amount_paid numeric(12,2) not null default 0,
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists rejected_reason text,
  add column if not exists checked_in_at timestamptz,
  add column if not exists checked_out_at timestamptz;

create unique index if not exists bookings_idempotency_idx on public.bookings(idempotency_key) where idempotency_key is not null;

create table if not exists public.booking_reservations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  bed_id uuid not null references public.beds(id) on delete cascade,
  status text not null default 'held' check (status in ('held','confirmed','released','consumed')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One active hold/confirmation per bed at any moment.
create unique index if not exists booking_reservations_active_bed_idx
  on public.booking_reservations(bed_id) where status in ('held','confirmed');

create index if not exists booking_reservations_booking_idx on public.booking_reservations(booking_id);

create table if not exists public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  event text not null,
  actor_id uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists booking_events_booking_idx on public.booking_events(booking_id, created_at);

create table if not exists public.booking_payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider text not null default 'razorpay',
  provider_payment_id text not null,
  amount numeric(12,2) not null default 0,
  status text not null default 'captured' check (status in ('captured','refunded','failed')),
  idempotency_key text,
  payload jsonb not null default '{}'::jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_payment_id)
);

create index if not exists booking_payments_booking_idx on public.booking_payments(booking_id);

-- ---------- 1) Request a booking (atomic) ----------
create or replace function public.create_booking_request(
  p_property_id uuid,
  p_bed_id uuid,
  p_full_name text,
  p_phone text,
  p_move_in date,
  p_months int default 6,
  p_idempotency_key text default null,
  p_hold_minutes int default 30
)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
  v_org uuid;
  v_rent numeric(12,2);
  v_deposit numeric(12,2);
  v_conflict int;
begin
  if coalesce(trim(p_full_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;

  -- Idempotent replay: same key returns the same booking, never a duplicate.
  if p_idempotency_key is not null then
    select * into v_booking from public.bookings where idempotency_key = p_idempotency_key limit 1;
    if found then return v_booking; end if;
  end if;

  select organization_id into v_org from public.properties where id = p_property_id;
  if not found then raise exception 'PROPERTY_NOT_FOUND'; end if;

  -- Lock the bed row so two visitors cannot reserve it concurrently.
  perform 1 from public.beds where id = p_bed_id and property_id = p_property_id for update;
  if not found then raise exception 'BED_NOT_FOUND'; end if;

  -- Occupied by an active stay overlapping the requested move-in.
  select count(*) into v_conflict
  from public.stays s
  where s.bed_id = p_bed_id
    and s.status = 'active'
    and (s.end_date is null or s.end_date > coalesce(p_move_in, current_date));
  if v_conflict > 0 then raise exception 'BED_OCCUPIED'; end if;

  -- Another live hold or confirmed booking on this bed.
  select count(*) into v_conflict
  from public.booking_reservations r
  where r.bed_id = p_bed_id
    and (r.status = 'confirmed' or (r.status = 'held' and r.expires_at > now()));
  if v_conflict > 0 then raise exception 'BED_RESERVED'; end if;

  select coalesce(b.monthly_rent, rm.monthly_rent, 0),
         coalesce(b.security_deposit, rm.security_deposit, 0)
    into v_rent, v_deposit
  from public.beds b
  join public.rooms rm on rm.id = b.room_id
  where b.id = p_bed_id;

  insert into public.bookings (
    organization_id, property_id, bed_id, full_name, phone, status,
    move_in_date, monthly_rent, deposit, idempotency_key, reservation_expires_at,
    booking_range
  ) values (
    v_org, p_property_id, p_bed_id, trim(p_full_name), nullif(trim(p_phone), ''), 'pending',
    coalesce(p_move_in, current_date), v_rent, v_deposit, p_idempotency_key,
    now() + make_interval(mins => greatest(5, coalesce(p_hold_minutes, 30))),
    daterange(
      coalesce(p_move_in, current_date),
      (coalesce(p_move_in, current_date)
        + make_interval(months => greatest(1, coalesce(p_months, 6))))::date,
      '[)'
    )
  ) returning * into v_booking;

  insert into public.booking_reservations (booking_id, bed_id, status, expires_at)
  values (v_booking.id, p_bed_id, 'held', v_booking.reservation_expires_at);

  insert into public.booking_events (booking_id, event, metadata)
  values (v_booking.id, 'requested', jsonb_build_object('months', p_months, 'hold_minutes', p_hold_minutes));

  return v_booking;
end $$;

-- ---------- 2) Owner decision (permission checked) ----------
create or replace function public.decide_booking(
  p_booking_id uuid,
  p_actor_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
  v_allowed boolean;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;

  select exists (
    select 1
    from public.bookings b
    left join public.organization_members m
      on m.organization_id = b.organization_id and m.user_id = p_actor_id
    left join public.organizations o on o.id = b.organization_id
    where b.id = p_booking_id
      and (
        m.role::text in ('owner','property_manager','super_admin')
        or o.owner_user_id = p_actor_id
      )
  ) into v_allowed;
  if not v_allowed then raise exception 'NOT_ALLOWED'; end if;

  if v_booking.status not in ('pending') then raise exception 'INVALID_STATE'; end if;

  if p_approve then
    update public.bookings
      set status = 'approved', approved_by = p_actor_id, updated_at = now(),
          reservation_expires_at = now() + interval '2 hours'
      where id = p_booking_id returning * into v_booking;
    update public.booking_reservations
      set status = 'held', expires_at = now() + interval '2 hours', updated_at = now()
      where booking_id = p_booking_id and status = 'held';
  else
    update public.bookings
      set status = 'rejected', rejected_reason = p_reason, updated_at = now(),
          reservation_expires_at = null
      where id = p_booking_id returning * into v_booking;
    update public.booking_reservations
      set status = 'released', updated_at = now()
      where booking_id = p_booking_id and status = 'held';
  end if;

  insert into public.booking_events (booking_id, event, actor_id, metadata)
  values (p_booking_id, case when p_approve then 'approved' else 'rejected' end, p_actor_id,
          jsonb_build_object('reason', p_reason));

  return v_booking;
end $$;

-- ---------- 3) Verified payment confirmation (idempotent) ----------
create or replace function public.confirm_booking_payment(
  p_booking_id uuid,
  p_provider text,
  p_provider_payment_id text,
  p_amount numeric,
  p_payload jsonb default '{}'::jsonb
)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_booking.status in ('confirmed','completed') then return v_booking; end if;
  if v_booking.status <> 'approved' then raise exception 'INVALID_STATE'; end if;

  insert into public.booking_payments (booking_id, provider, provider_payment_id, amount, payload, verified_at)
  values (p_booking_id, p_provider, p_provider_payment_id, p_amount, p_payload, now())
  on conflict (provider, provider_payment_id) do nothing;
  if not found then
    -- Replay of the same gateway payment: return the confirmed booking, never double-confirm.
    select * into v_booking from public.bookings where id = p_booking_id;
    return v_booking;
  end if;

  update public.bookings
    set status = 'confirmed', payment_status = 'paid', amount_paid = p_amount,
        reservation_expires_at = null, updated_at = now()
    where id = p_booking_id returning * into v_booking;

  update public.booking_reservations
    set status = 'confirmed', expires_at = null, updated_at = now()
    where booking_id = p_booking_id and status = 'held';

  if not exists (select 1 from public.agreements where stay_id is null and property_id = v_booking.property_id and tenant_id is null) then
    insert into public.agreements (property_id, status) values (v_booking.property_id, 'draft');
  end if;

  insert into public.deposit_ledger (property_id, amount, entry_type, note)
  values (v_booking.property_id, coalesce(v_booking.deposit, 0), 'collected', 'Booking ' || p_booking_id);

  insert into public.booking_events (booking_id, event, metadata)
  values (p_booking_id, 'payment_confirmed', jsonb_build_object('provider', p_provider, 'payment_id', p_provider_payment_id, 'amount', p_amount));

  return v_booking;
end $$;

-- ---------- 4) Check-in: booking becomes an active stay + first invoice ----------
create or replace function public.check_in_booking(
  p_booking_id uuid,
  p_actor_id uuid default null
)
returns public.stays
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
  v_tenant_id uuid;
  v_stay public.stays;
  v_month text := to_char(current_date, 'YYYY-MM') || '-01';
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_booking.status <> 'confirmed' then raise exception 'BOOKING_NOT_CONFIRMED'; end if;
  if v_booking.checked_in_at is not null then
    select * into v_stay from public.stays where booking_id = p_booking_id order by created_at desc limit 1;
    return v_stay;
  end if;

  perform 1 from public.beds where id = v_booking.bed_id for update;

  select id into v_tenant_id from public.tenants
   where property_id = v_booking.property_id
     and full_name = v_booking.full_name
     and coalesce(phone, '') = coalesce(v_booking.phone, '')
   limit 1;

  if v_tenant_id is null then
    insert into public.tenants (
      property_id, bed_id, full_name, phone, move_in_date,
      monthly_rent, security_deposit, status
    ) values (
      v_booking.property_id, v_booking.bed_id, v_booking.full_name, v_booking.phone,
      coalesce(v_booking.move_in_date, current_date),
      coalesce(v_booking.monthly_rent, 0), coalesce(v_booking.deposit, 0), 'active'
    ) returning id into v_tenant_id;
  else
    update public.tenants
      set bed_id = v_booking.bed_id, status = 'active',
          move_in_date = coalesce(move_in_date, current_date)
      where id = v_tenant_id;
  end if;

  insert into public.stays (booking_id, property_id, bed_id, tenant_id, start_date, status, stay_range)
  values (p_booking_id, v_booking.property_id, v_booking.bed_id, v_tenant_id,
          coalesce(v_booking.move_in_date, current_date), 'active',
          daterange(coalesce(v_booking.move_in_date, current_date), null, '[)'))
  returning * into v_stay;

  update public.beds set status = 'occupied' where id = v_booking.bed_id;
  update public.booking_reservations set status = 'consumed', updated_at = now()
   where booking_id = p_booking_id and status = 'confirmed';
  update public.bookings set checked_in_at = now(), updated_at = now() where id = p_booking_id;

  if not exists (
    select 1 from public.payments where tenant_id = v_tenant_id and month = v_month
  ) then
    insert into public.payments (tenant_id, property_id, month, amount_due, amount_paid, status, mode, electricity_amount)
    values (v_tenant_id, v_booking.property_id, v_month, coalesce(v_booking.monthly_rent, 0), 0, 'pending', null, 0);
  end if;

  insert into public.booking_events (booking_id, event, actor_id, metadata)
  values (p_booking_id, 'checked_in', p_actor_id, jsonb_build_object('stay_id', v_stay.id, 'tenant_id', v_tenant_id));

  return v_stay;
end $$;

-- ---------- 5) Check-out + deposit settlement ----------
create or replace function public.check_out_booking(
  p_booking_id uuid,
  p_damage_deduction numeric default 0,
  p_notes text default null
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
  v_stay public.stays;
  v_tenant public.tenants;
  v_unpaid numeric(12,2) := 0;
  v_refund numeric(12,2) := 0;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;
  if v_booking.checked_out_at is not null then
    return jsonb_build_object('already_checked_out', true, 'booking_id', p_booking_id);
  end if;

  select * into v_stay from public.stays where booking_id = p_booking_id and status = 'active' order by created_at desc limit 1;
  if not found then raise exception 'NO_ACTIVE_STAY'; end if;

  select * into v_tenant from public.tenants where id = v_stay.tenant_id;

  select coalesce(sum(greatest(amount_due - amount_paid, 0)), 0) into v_unpaid
  from public.payments
  where tenant_id = v_stay.tenant_id and status in ('pending','overdue','partial');

  v_refund := greatest(coalesce(v_tenant.security_deposit, 0) - v_unpaid - coalesce(p_damage_deduction, 0), 0);

  update public.stays
     set end_date = current_date, status = 'completed',
         stay_range = daterange(start_date, current_date, '[)')
   where id = v_stay.id;
  update public.beds set status = 'vacant' where id = v_stay.bed_id;
  update public.booking_reservations set status = 'released', updated_at = now() where booking_id = p_booking_id;
  update public.bookings set status = 'completed', checked_out_at = now(), updated_at = now() where id = p_booking_id;
  update public.tenants
    set status = 'past', move_out_date = current_date, bed_id = null
    where id = v_stay.tenant_id;

  insert into public.deposit_ledger (property_id, tenant_id, amount, entry_type, note)
  values (v_booking.property_id, v_stay.tenant_id, v_refund, 'refunded',
          coalesce(p_notes, 'Check-out settlement'));

  insert into public.booking_events (booking_id, event, metadata)
  values (p_booking_id, 'checked_out', jsonb_build_object(
    'deposit', coalesce(v_tenant.security_deposit, 0),
    'unpaid_rent', v_unpaid,
    'damage_deduction', coalesce(p_damage_deduction, 0),
    'refund', v_refund
  ));

  return jsonb_build_object(
    'booking_id', p_booking_id,
    'deposit', coalesce(v_tenant.security_deposit, 0),
    'unpaid_rent', v_unpaid,
    'damage_deduction', coalesce(p_damage_deduction, 0),
    'refund', v_refund
  );
end $$;

-- ---------- 6) Reservation expiry (cron) ----------
create or replace function public.expire_booking_holds()
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_count int := 0;
  r record;
begin
  for r in
    select br.id, br.booking_id
    from public.booking_reservations br
    where br.status = 'held' and br.expires_at is not null and br.expires_at <= now()
  loop
    update public.booking_reservations set status = 'released', updated_at = now() where id = r.id;
    update public.bookings
      set status = 'cancelled', reservation_expires_at = null, updated_at = now()
      where id = r.booking_id and status in ('pending','approved');
    insert into public.booking_events (booking_id, event, metadata)
      values (r.booking_id, 'hold_expired', '{}'::jsonb);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- ---------- 7) Availability view for the marketplace ----------
create or replace function public.bed_availability(p_property_id uuid)
returns table (
  bed_id uuid,
  room_id uuid,
  room_name text,
  bed_label text,
  rent numeric,
  deposit numeric,
  is_available boolean,
  held_until timestamptz
)
language sql stable security definer set search_path = public as $$
  select b.id, b.room_id, rm.name, b.label,
         coalesce(b.monthly_rent, rm.monthly_rent, 0),
         coalesce(b.security_deposit, rm.security_deposit, 0),
         not exists (
           select 1 from public.stays s
           where s.bed_id = b.id and s.status = 'active'
         ) and not exists (
           select 1 from public.booking_reservations br
           where br.bed_id = b.id
             and (br.status = 'confirmed' or (br.status = 'held' and br.expires_at > now()))
         ) as is_available,
         (select br.expires_at from public.booking_reservations br
           where br.bed_id = b.id and br.status = 'held' and br.expires_at > now()
           order by br.expires_at desc limit 1) as held_until
  from public.beds b
  join public.rooms rm on rm.id = b.room_id
  where b.property_id = p_property_id
  order by rm.name, b.label;
$$;

-- ---------- Grants: only the server (service role) executes engine functions ----------
revoke all on function public.create_booking_request(uuid, uuid, text, text, date, int, text, int) from public, anon, authenticated;
revoke all on function public.decide_booking(uuid, uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.confirm_booking_payment(uuid, text, text, numeric, jsonb) from public, anon, authenticated;
revoke all on function public.check_in_booking(uuid, uuid) from public, anon, authenticated;
revoke all on function public.check_out_booking(uuid, numeric, text) from public, anon, authenticated;
revoke all on function public.expire_booking_holds() from public, anon, authenticated;
revoke all on function public.bed_availability(uuid) from public, anon, authenticated;

grant execute on function public.create_booking_request(uuid, uuid, text, text, date, int, text, int) to service_role;
grant execute on function public.decide_booking(uuid, uuid, boolean, text) to service_role;
grant execute on function public.confirm_booking_payment(uuid, text, text, numeric, jsonb) to service_role;
grant execute on function public.check_in_booking(uuid, uuid) to service_role;
grant execute on function public.check_out_booking(uuid, numeric, text) to service_role;
grant execute on function public.expire_booking_holds() to service_role;
grant execute on function public.bed_availability(uuid) to service_role;

-- ---------- RLS ----------
alter table public.booking_reservations enable row level security;
alter table public.booking_events enable row level security;
alter table public.booking_payments enable row level security;

drop policy if exists booking_reservations_read on public.booking_reservations;
create policy booking_reservations_read on public.booking_reservations for select to authenticated
using (exists (
  select 1 from public.bookings b where b.id = booking_reservations.booking_id
  and (public.is_org_member(b.organization_id) or exists (select 1 from public.organizations o where o.id = b.organization_id and o.owner_user_id = auth.uid()))
));

drop policy if exists booking_events_read on public.booking_events;
create policy booking_events_read on public.booking_events for select to authenticated
using (exists (
  select 1 from public.bookings b where b.id = booking_events.booking_id
  and (public.is_org_member(b.organization_id) or exists (select 1 from public.organizations o where o.id = b.organization_id and o.owner_user_id = auth.uid()))
));

drop policy if exists booking_payments_read on public.booking_payments;
create policy booking_payments_read on public.booking_payments for select to authenticated
using (exists (
  select 1 from public.bookings b where b.id = booking_payments.booking_id
  and (public.is_org_member(b.organization_id) or exists (select 1 from public.organizations o where o.id = b.organization_id and o.owner_user_id = auth.uid()))
));

-- Index for the expiry cron.
create index if not exists booking_reservations_expiry_idx on public.booking_reservations(expires_at) where status = 'held';
