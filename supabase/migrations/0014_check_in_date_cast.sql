-- check_in_booking compared payments.month (date) to a text value and failed
-- with "operator does not exist: date = text". Found by the booking engine
-- integration test. Fix: keep the month as a date end to end.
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
  v_month date := date_trunc('month', current_date)::date;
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
