-- Harden check_out_booking: a stay whose check-out is attempted on or before
-- its start date produced "range lower bound must be less than or equal to
-- range upper bound" and rolled back the whole checkout. Found by the booking
-- engine integration test.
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
     set end_date = greatest(current_date, start_date), status = 'completed',
         stay_range = daterange(start_date, greatest(current_date, start_date), '[)')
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
