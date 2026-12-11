-- Constraints, indexes, RLS for remaining tables

-- No overlapping stays for same bed (active stays)
alter table public.stays add column if not exists stay_range daterange;
update public.stays set stay_range = daterange(start_date, coalesce(end_date, 'infinity'::date), '[)') where stay_range is null;
create or replace function public.stays_set_range() returns trigger language plpgsql as $$
begin
  new.stay_range := daterange(new.start_date, coalesce(new.end_date, 'infinity'::date), '[)');
  return new;
end; $$;
drop trigger if exists trg_stays_set_range on public.stays;
create trigger trg_stays_set_range before insert or update of start_date,end_date on public.stays
for each row execute function public.stays_set_range();

do $$ begin
  alter table public.stays add constraint stays_no_overlap
  exclude using gist (bed_id with =, stay_range with &&) where (status in ('active','confirmed'));
exception when duplicate_object then null; when others then raise notice 'stays_no_overlap not added: %', sqlerrm; end $$;

-- No overlapping confirmed/approved bookings for same bed
alter table public.bookings add column if not exists booking_range daterange;
update public.bookings set booking_range = daterange(move_in_date, coalesce(move_out_date, move_in_date + 30), '[)')
where booking_range is null and move_in_date is not null;
create or replace function public.bookings_set_range() returns trigger language plpgsql as $$
begin
  if new.move_in_date is not null then
    new.booking_range := daterange(new.move_in_date, coalesce(new.move_out_date, new.move_in_date + 30), '[)');
  else
    new.booking_range := null;
  end if;
  return new;
end; $$;
drop trigger if exists trg_bookings_set_range on public.bookings;
create trigger trg_bookings_set_range before insert or update of move_in_date,move_out_date on public.bookings
for each row execute function public.bookings_set_range();

do $$ begin
  alter table public.bookings add constraint bookings_no_overlap
  exclude using gist (bed_id with =, booking_range with &&) where (status in ('confirmed','approved') and bed_id is not null and booking_range is not null);
exception when duplicate_object then null; when others then raise notice 'bookings_no_overlap not added: %', sqlerrm; end $$;

-- Unique provider transaction IDs
create unique index if not exists payments_transaction_uidx on public.payments(transaction_id) where transaction_id is not null;
create unique index if not exists bookings_no_dup_active_idx on public.booking_beds(booking_id, bed_id);



-- Indexes
create index if not exists enquiries_property_idx on public.enquiries(property_id);
create index if not exists reports_property_idx on public.reports(property_id);
create index if not exists refunds_payment_idx on public.refunds(payment_id);
create index if not exists fin_tx_org_idx on public.financial_transactions(organization_id);
create index if not exists staff_org_idx on public.staff(organization_id);
create index if not exists tasks_property_idx on public.tasks(property_id);
create index if not exists complaints_property_idx on public.complaints(property_id);
create index if not exists messages_conv_idx on public.messages(conversation_id);
create index if not exists support_org_idx on public.support_tickets(organization_id);
create index if not exists webhook_events_lookup_idx on public.webhook_events(provider,event_id);
create index if not exists verification_property_idx on public.verification_requests(property_id);

-- RLS enable
alter table public.property_documents enable row level security;
alter table public.floors enable row level security;
alter table public.room_types enable row level security;
alter table public.booking_payments enable row level security;
alter table public.tenant_documents enable row level security;
alter table public.check_in_records enable row level security;
alter table public.check_out_records enable row level security;
alter table public.enquiries enable row level security;
alter table public.reports enable row level security;
alter table public.refunds enable row level security;
alter table public.expense_categories enable row level security;
alter table public.vendors enable row level security;
alter table public.salaries enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.staff_property_assignments enable row level security;
alter table public.attendance enable row level security;
alter table public.tasks enable row level security;
alter table public.complaint_comments enable row level security;
alter table public.visitors enable row level security;
alter table public.visitor_logs enable row level security;
alter table public.meal_plans enable row level security;
alter table public.meal_attendance enable row level security;
alter table public.announcements enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.support_tickets enable row level security;
alter table public.ai_tool_logs enable row level security;
alter table public.admin_actions enable row level security;
alter table public.verification_requests enable row level security;
alter table public.disputes enable row level security;
alter table public.webhook_events enable row level security;
alter table public.platform_settings enable row level security;

-- Helper: org ownership via property
create or replace function public.can_access_org(org_id uuid)
returns boolean language sql stable as $$
  select org_id is not null and public.is_org_member(org_id);
$$;

-- Property-scoped tables
drop policy if exists property_documents_rw on public.property_documents;
create policy property_documents_rw on public.property_documents for all to authenticated
  using (public.owns_property(property_id) or public.can_access_org(organization_id))
  with check (public.owns_property(property_id) or public.can_access_org(organization_id));

drop policy if exists floors_rw on public.floors;
create policy floors_rw on public.floors for all to authenticated
  using (public.owns_property(property_id))
  with check (public.owns_property(property_id));

drop policy if exists room_types_rw on public.room_types;
create policy room_types_rw on public.room_types for all to authenticated
  using ((property_id is not null and public.owns_property(property_id)) or public.can_access_org(organization_id))
  with check ((property_id is not null and public.owns_property(property_id)) or public.can_access_org(organization_id));

drop policy if exists booking_payments_rw on public.booking_payments;
create policy booking_payments_rw on public.booking_payments for all to authenticated
  using (public.can_access_org(organization_id) or exists(select 1 from public.bookings b where b.id=booking_id and (public.owns_property(b.property_id) or b.tenant_user_id=auth.uid())))
  with check (public.can_access_org(organization_id) or exists(select 1 from public.bookings b where b.id=booking_id and public.owns_property(b.property_id)));

drop policy if exists tenant_documents_rw on public.tenant_documents;
create policy tenant_documents_rw on public.tenant_documents for all to authenticated
  using (public.can_access_org(organization_id) or exists(select 1 from public.tenants t where t.id=tenant_id and public.owns_property(t.property_id)))
  with check (public.can_access_org(organization_id) or exists(select 1 from public.tenants t where t.id=tenant_id and public.owns_property(t.property_id)));

drop policy if exists checkin_rw on public.check_in_records;
create policy checkin_rw on public.check_in_records for all to authenticated
  using (public.can_access_org(organization_id) or exists(select 1 from public.stays s where s.id=stay_id and public.owns_property(s.property_id)))
  with check (public.can_access_org(organization_id) or exists(select 1 from public.stays s where s.id=stay_id and public.owns_property(s.property_id)));

drop policy if exists checkout_rw on public.check_out_records;
create policy checkout_rw on public.check_out_records for all to authenticated
  using (public.can_access_org(organization_id) or exists(select 1 from public.stays s where s.id=stay_id and public.owns_property(s.property_id)))
  with check (public.can_access_org(organization_id) or exists(select 1 from public.stays s where s.id=stay_id and public.owns_property(s.property_id)));

-- Enquiries/reviews/visits public insert, owner read
drop policy if exists enquiries_public_insert on public.enquiries;
create policy enquiries_public_insert on public.enquiries for insert to anon, authenticated with check (true);
drop policy if exists enquiries_owner_read on public.enquiries;
create policy enquiries_owner_read on public.enquiries for select to authenticated using (public.owns_property(property_id));
drop policy if exists enquiries_owner_update on public.enquiries;
create policy enquiries_owner_update on public.enquiries for update to authenticated using (public.owns_property(property_id));

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to anon, authenticated with check (true);
drop policy if exists reports_owner_read on public.reports;
create policy reports_owner_read on public.reports for select to authenticated using ((property_id is not null and public.owns_property(property_id)) or reporter_user_id = auth.uid());
drop policy if exists reports_admin_update on public.reports;
create policy reports_admin_update on public.reports for update to authenticated using (exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)));

-- Finance/ops org or property owner
drop policy if exists refunds_rw on public.refunds;
create policy refunds_rw on public.refunds for all to authenticated
  using (public.can_access_org(organization_id)) with check (public.can_access_org(organization_id));

drop policy if exists expense_categories_rw on public.expense_categories;
create policy expense_categories_rw on public.expense_categories for all to authenticated
  using (public.can_access_org(organization_id)) with check (public.can_access_org(organization_id));

drop policy if exists vendors_rw on public.vendors;
create policy vendors_rw on public.vendors for all to authenticated
  using (public.can_access_org(organization_id)) with check (public.can_access_org(organization_id));

drop policy if exists salaries_rw on public.salaries;
create policy salaries_rw on public.salaries for all to authenticated
  using (public.can_access_org(organization_id)) with check (public.can_access_org(organization_id));

drop policy if exists financial_transactions_rw on public.financial_transactions;
create policy financial_transactions_rw on public.financial_transactions for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)));

drop policy if exists staff_assignments_rw on public.staff_property_assignments;
create policy staff_assignments_rw on public.staff_property_assignments for all to authenticated
  using (public.can_access_org(organization_id) or public.owns_property(property_id))
  with check (public.can_access_org(organization_id) or public.owns_property(property_id));

drop policy if exists attendance_rw on public.attendance;
create policy attendance_rw on public.attendance for all to authenticated
  using (public.can_access_org(organization_id)) with check (public.can_access_org(organization_id));

drop policy if exists tasks_rw on public.tasks;
create policy tasks_rw on public.tasks for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)));

drop policy if exists complaint_comments_rw on public.complaint_comments;
create policy complaint_comments_rw on public.complaint_comments for all to authenticated
  using (exists(select 1 from public.complaints c where c.id=complaint_id and public.owns_property(c.property_id)))
  with check (exists(select 1 from public.complaints c where c.id=complaint_id and public.owns_property(c.property_id)));

drop policy if exists visitors_rw on public.visitors;
create policy visitors_rw on public.visitors for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)));

drop policy if exists visitor_logs_rw on public.visitor_logs;
create policy visitor_logs_rw on public.visitor_logs for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)));

drop policy if exists meal_plans_rw on public.meal_plans;
create policy meal_plans_rw on public.meal_plans for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)));

drop policy if exists meal_attendance_rw on public.meal_attendance;
create policy meal_attendance_rw on public.meal_attendance for all to authenticated
  using (public.can_access_org(organization_id)) with check (public.can_access_org(organization_id));

drop policy if exists announcements_rw on public.announcements;
create policy announcements_rw on public.announcements for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)));

drop policy if exists conversations_rw on public.conversations;
create policy conversations_rw on public.conversations for all to authenticated
  using (public.can_access_org(organization_id) or created_by = auth.uid())
  with check (public.can_access_org(organization_id) or created_by = auth.uid());

drop policy if exists messages_rw on public.messages;
create policy messages_rw on public.messages for all to authenticated
  using (exists(select 1 from public.conversations c where c.id=conversation_id and (public.can_access_org(c.organization_id) or c.created_by=auth.uid())))
  with check (exists(select 1 from public.conversations c where c.id=conversation_id and (public.can_access_org(c.organization_id) or c.created_by=auth.uid())));

drop policy if exists support_tickets_rw on public.support_tickets;
create policy support_tickets_rw on public.support_tickets for all to authenticated
  using (public.can_access_org(organization_id) or created_by = auth.uid())
  with check (public.can_access_org(organization_id) or created_by = auth.uid());

drop policy if exists ai_tool_logs_rw on public.ai_tool_logs;
create policy ai_tool_logs_rw on public.ai_tool_logs for all to authenticated
  using (public.can_access_org(organization_id) or user_id = auth.uid())
  with check (public.can_access_org(organization_id) or user_id = auth.uid());

drop policy if exists admin_actions_admin on public.admin_actions;
create policy admin_actions_admin on public.admin_actions for all to authenticated
  using (exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)))
  with check (exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)));

drop policy if exists verification_requests_rw on public.verification_requests;
create policy verification_requests_rw on public.verification_requests for all to authenticated
  using (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)) or exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)))
  with check (public.can_access_org(organization_id) or (property_id is not null and public.owns_property(property_id)) or exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)));

drop policy if exists disputes_rw on public.disputes;
create policy disputes_rw on public.disputes for all to authenticated
  using (public.can_access_org(organization_id) or raised_by = auth.uid() or exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)))
  with check (public.can_access_org(organization_id) or raised_by = auth.uid() or exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)));

drop policy if exists webhook_events_service_only on public.webhook_events;
create policy webhook_events_service_only on public.webhook_events for select to authenticated
  using (exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)));

drop policy if exists platform_settings_read on public.platform_settings;
create policy platform_settings_read on public.platform_settings for select to authenticated using (true);
drop policy if exists platform_settings_admin_write on public.platform_settings;
create policy platform_settings_admin_write on public.platform_settings for all to authenticated
  using (exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)))
  with check (exists(select 1 from public.profiles pr where pr.id=auth.uid() and (pr.role in ('admin','super_admin') or coalesce(pr.is_super_admin,false)=true)));
