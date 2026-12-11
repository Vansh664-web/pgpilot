-- Reconcile booking_payments with the booking engine contract.
--
-- 0009 created booking_payments with a payment_status enum and no payload or
-- verified_at, while 0012's create table if not exists silently kept the old
-- shape. The result: confirm_booking_payment() referenced columns that did not
-- exist, so every gateway confirmation failed. Found by the booking engine
-- integration test (supabase/tests/booking_engine.sql).

alter table public.booking_payments
  add column if not exists idempotency_key text,
  add column if not exists payload jsonb not null default '{}'::jsonb,
  add column if not exists verified_at timestamptz;

-- The engine records captures, not rent dues: move the status column off the
-- payment_status enum onto the text contract 0012 declared.
alter table public.booking_payments alter column status drop default;
alter table public.booking_payments alter column status type text using status::text;
alter table public.booking_payments alter column status set default 'captured';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.booking_payments'::regclass
      and conname = 'booking_payments_status_check'
  ) then
    alter table public.booking_payments
      add constraint booking_payments_status_check
      check (status in ('captured', 'refunded', 'failed'));
  end if;
end $$;

-- Every payment belongs to the organization of its booking; keep the existing
-- column useful for RLS and reporting.
update public.booking_payments bp
set organization_id = b.organization_id
from public.bookings b
where bp.organization_id is null and b.id = bp.booking_id;

comment on column public.booking_payments.payload is 'Provider webhook payload kept for audit and replay.';
comment on column public.booking_payments.verified_at is 'Set when the provider signature was verified.';
