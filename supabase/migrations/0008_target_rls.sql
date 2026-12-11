-- Basic RLS for target architecture tables (additive)
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.member_permissions enable row level security;
alter table public.invitations enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_beds enable row level security;
alter table public.stays enable row level security;
alter table public.agreements enable row level security;
alter table public.deposit_ledger enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

create or replace function public.owns_property(pid uuid)
returns boolean language sql stable as $$
  select exists (
    select 1 from public.properties p
    where p.id = pid and p.owner_key = auth.uid()::text
  );
$$;

create or replace function public.is_org_member(org_id uuid)
returns boolean language sql stable as $$
  select exists(
    select 1 from public.organization_members m
    where m.organization_id = org_id and m.user_id = auth.uid() and m.status='active'
  );
$$;

-- orgs/members: member can read own org
drop policy if exists orgs_member_read on public.organizations;
create policy orgs_member_read on public.organizations for select to authenticated
  using (owner_user_id = auth.uid() or public.is_org_member(id));
drop policy if exists orgs_owner_write on public.organizations;
create policy orgs_owner_write on public.organizations for insert to authenticated
  with check (owner_user_id = auth.uid());
drop policy if exists orgs_owner_update on public.organizations;
create policy orgs_owner_update on public.organizations for update to authenticated
  using (owner_user_id = auth.uid());

drop policy if exists org_members_read on public.organization_members;
create policy org_members_read on public.organization_members for select to authenticated
  using (user_id = auth.uid() or public.is_org_member(organization_id));
drop policy if exists org_members_owner_write on public.organization_members;
create policy org_members_owner_write on public.organization_members for all to authenticated
  using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));

-- bookings/stays/invoices: property owner or org member
drop policy if exists bookings_read on public.bookings;
create policy bookings_read on public.bookings for select to authenticated
  using (public.owns_property(property_id) or (organization_id is not null and public.is_org_member(organization_id)) or tenant_user_id = auth.uid());
drop policy if exists bookings_write on public.bookings;
create policy bookings_write on public.bookings for insert to authenticated
  with check (public.owns_property(property_id) or tenant_user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)));
drop policy if exists bookings_update on public.bookings;
create policy bookings_update on public.bookings for update to authenticated
  using (public.owns_property(property_id) or (organization_id is not null and public.is_org_member(organization_id)));

drop policy if exists stays_rw on public.stays;
create policy stays_rw on public.stays for all to authenticated
  using (public.owns_property(property_id) or (exists(select 1 from public.properties p where p.id=property_id and p.organization_id is not null and public.is_org_member(p.organization_id))))
  with check (public.owns_property(property_id) or (exists(select 1 from public.properties p where p.id=property_id and p.organization_id is not null and public.is_org_member(p.organization_id))));

drop policy if exists invoices_rw on public.invoices;
create policy invoices_rw on public.invoices for all to authenticated
  using (public.owns_property(property_id) or (organization_id is not null and public.is_org_member(organization_id)))
  with check (public.owns_property(property_id) or (organization_id is not null and public.is_org_member(organization_id)));

drop policy if exists invoice_items_rw on public.invoice_items;
create policy invoice_items_rw on public.invoice_items for all to authenticated
  using (exists(select 1 from public.invoices i where i.id=invoice_id and (public.owns_property(i.property_id) or (i.organization_id is not null and public.is_org_member(i.organization_id)))))
  with check (exists(select 1 from public.invoices i where i.id=invoice_id and (public.owns_property(i.property_id) or (i.organization_id is not null and public.is_org_member(i.organization_id)))));

drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications for all to authenticated
  using (user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)))
  with check (user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)));

drop policy if exists audit_org_read on public.audit_logs;
create policy audit_org_read on public.audit_logs for select to authenticated
  using (actor_user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)));

drop policy if exists ai_conv_own on public.ai_conversations;
create policy ai_conv_own on public.ai_conversations for all to authenticated
  using (user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)))
  with check (user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)));
drop policy if exists ai_msg_own on public.ai_messages;
create policy ai_msg_own on public.ai_messages for all to authenticated
  using (exists(select 1 from public.ai_conversations c where c.id=conversation_id and (c.user_id = auth.uid() or (c.organization_id is not null and public.is_org_member(c.organization_id)))))
  with check (exists(select 1 from public.ai_conversations c where c.id=conversation_id and (c.user_id = auth.uid() or (c.organization_id is not null and public.is_org_member(c.organization_id)))));
