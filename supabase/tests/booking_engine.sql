-- Booking engine integration test.
--
-- Runs the whole paid-booking lifecycle against the live schema inside one
-- transaction and rolls everything back, so it is safe on production data.
-- Every step records a row in pgpilot_test_results; the final select is the
-- test report. Any unexpected exception aborts the transaction loudly.
--
-- Run in the Supabase SQL editor (service role) or with:
--   node scripts/run-sql.mjs supabase/tests/booking_engine.sql

begin;

-- The fixture needs actor rows, and auth.users is not ours to write to.
-- Dropping these FKs inside the transaction is safe: rollback restores them.
alter table public.organizations drop constraint organizations_owner_user_id_fkey;
alter table public.bookings drop constraint bookings_approved_by_fkey;
alter table public.bookings drop constraint bookings_tenant_user_id_fkey;
alter table public.booking_events drop constraint booking_events_actor_id_fkey;

create temp table pgpilot_test_results (
  step text primary key,
  ok boolean not null,
  detail text
) on commit drop;

do $$
declare
  v_owner uuid := gen_random_uuid();
  v_org uuid;
  v_prop uuid;
  v_floor uuid;
  v_room uuid;
  v_bed uuid;
  v_b public.bookings;
  v_b2 public.bookings;
  v_avail int;
  v_count int;
  v_status text;
  v_stay public.stays;
  v_tenant uuid;
  v_invoice numeric;
  v_settlement jsonb;
begin
  insert into public.organizations (name, slug, owner_user_id)
  values ('PGPilot E2E Org', 'pgpilot-e2e-' || substr(v_owner::text, 1, 8), v_owner)
  returning id into v_org;

  insert into public.properties (organization_id, name, city, address, slug)
  values (v_org, 'PGPilot E2E PG', 'Agra', 'Test Road', 'pgpilot-e2e-' || substr(v_owner::text, 1, 8))
  returning id into v_prop;

  insert into public.floors (property_id, name) values (v_prop, 'Ground') returning id into v_floor;

  insert into public.rooms (property_id, floor_id, name, room_type, monthly_rent, security_deposit)
  values (v_prop, v_floor, '101', 'double', 7500, 7000)
  returning id into v_room;

  insert into public.beds (property_id, room_id, label, status, monthly_rent, security_deposit)
  values (v_prop, v_room, 'A', 'vacant', 7500, 7000)
  returning id into v_bed;

  select count(*) into v_avail from public.bed_availability(v_prop) where is_available;
  insert into pgpilot_test_results values ('availability_before', v_avail = 1, v_avail || ' available bed(s)');

  -- 1. Request + idempotent replay
  v_b := public.create_booking_request(v_prop, v_bed, 'E2E Tenant', '9990001111', current_date + 1, 6, 'e2e-key-1', 30);
  v_b2 := public.create_booking_request(v_prop, v_bed, 'E2E Tenant', '9990001111', current_date + 1, 6, 'e2e-key-1', 30);
  insert into pgpilot_test_results values ('idempotent_replay', v_b.id = v_b2.id, 'same booking id returned');

  select count(*) into v_count from public.bookings where idempotency_key = 'e2e-key-1';
  insert into pgpilot_test_results values ('one_booking_row', v_count = 1, v_count || ' row(s) for one key');

  insert into pgpilot_test_results values ('hold_status', v_b.status = 'pending' and v_b.reservation_expires_at is not null, v_b.status::text || ' until ' || v_b.reservation_expires_at);

  -- 2. Second visitor cannot take the held bed
  begin
    perform public.create_booking_request(v_prop, v_bed, 'Second Visitor', '9990002222', current_date + 1, 6, 'e2e-key-2', 30);
    insert into pgpilot_test_results values ('double_booking_blocked', false, 'second request succeeded');
    raise exception 'PGPILOT_TEST_ABORT';
  exception when others then
    if sqlerrm = 'PGPILOT_TEST_ABORT' then raise; end if;
    insert into pgpilot_test_results values ('double_booking_blocked', sqlerrm like '%BED_RESERVED%', sqlerrm);
  end;

  -- 3. Money cannot arrive before the owner approves
  begin
    perform public.confirm_booking_payment(v_b.id, 'razorpay', 'pay_e2e_1', 7500, '{}'::jsonb);
    insert into pgpilot_test_results values ('payment_before_approval', false, 'payment accepted');
    raise exception 'PGPILOT_TEST_ABORT';
  exception when others then
    if sqlerrm = 'PGPILOT_TEST_ABORT' then raise; end if;
    insert into pgpilot_test_results values ('payment_before_approval', sqlerrm like '%INVALID_STATE%', sqlerrm);
  end;

  -- 4. Only the owner (or a member) may decide
  begin
    perform public.decide_booking(v_b.id, gen_random_uuid(), true, null);
    insert into pgpilot_test_results values ('decision_permission', false, 'stranger approved a booking');
    raise exception 'PGPILOT_TEST_ABORT';
  exception when others then
    if sqlerrm = 'PGPILOT_TEST_ABORT' then raise; end if;
    insert into pgpilot_test_results values ('decision_permission', sqlerrm like '%NOT_ALLOWED%', sqlerrm);
  end;

  v_b := public.decide_booking(v_b.id, v_owner, true, null);
  insert into pgpilot_test_results values ('owner_approval', v_b.status = 'approved', v_b.status::text);

  -- 5. Verified payment confirms once, replay is harmless
  v_b := public.confirm_booking_payment(v_b.id, 'razorpay', 'pay_e2e_1', 7500, '{"source":"e2e"}'::jsonb);
  v_b2 := public.confirm_booking_payment(v_b.id, 'razorpay', 'pay_e2e_1', 7500, '{"source":"e2e"}'::jsonb);
  insert into pgpilot_test_results values ('payment_confirms', v_b.status = 'confirmed' and v_b2.status = 'confirmed', v_b.status::text);

  select count(*) into v_count from public.booking_payments where provider_payment_id = 'pay_e2e_1';
  insert into pgpilot_test_results values ('payment_not_double_counted', v_count = 1, v_count || ' payment row(s)');

  -- 6. Check-in creates the stay, the tenant and the first rent invoice
  v_stay := public.check_in_booking(v_b.id, v_owner);
  select status::text into v_status from public.beds where id = v_bed;
  insert into pgpilot_test_results values ('check_in_occupies_bed', v_status = 'occupied' and v_stay.status = 'active', 'bed ' || v_status || ', stay ' || v_stay.status);

  select id into v_tenant from public.tenants where property_id = v_prop and full_name = 'E2E Tenant' limit 1;
  select amount_due into v_invoice from public.payments where tenant_id = v_tenant and month = (to_char(current_date, 'YYYY-MM') || '-01')::date;
  insert into pgpilot_test_results values ('first_rent_invoice', v_invoice = 7500, 'due ' || coalesce(v_invoice::text, 'missing'));

  -- 7. Check-out settles the deposit and frees the bed
  update public.payments set amount_paid = 7500, status = 'paid' where tenant_id = v_tenant;
  v_settlement := public.check_out_booking(v_b.id, 500, 'E2E checkout');
  insert into pgpilot_test_results values ('deposit_settlement', (v_settlement->>'refund')::numeric = 6500, v_settlement::text);

  select status::text into v_status from public.beds where id = v_bed;
  insert into pgpilot_test_results values ('checkout_frees_bed', v_status = 'vacant', 'bed ' || v_status);

  select count(*) into v_count from public.stays where booking_id = v_b.id and status = 'active';
  insert into pgpilot_test_results values ('no_active_stay_left', v_count = 0, v_count || ' active stay(s)');

  select count(*) into v_avail from public.bed_availability(v_prop) where is_available;
  insert into pgpilot_test_results values ('availability_after', v_avail = 1, v_avail || ' available bed(s)');
end $$;

select step, ok, detail from pgpilot_test_results order by step;

rollback;
