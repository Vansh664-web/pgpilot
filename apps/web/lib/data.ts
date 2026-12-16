import { supabase } from './supabase/client';
import type { BookingRequest, Visit, Checkflow } from "./types";
import type { Property, Floor, Room, Bed, Tenant, Payment, Expense, Ticket, MeterReading, DepositSettlement, StaffMember } from './types';

export async function listProperties(): Promise<Property[]> {
  const { data, error } = await supabase.rpc('my_properties');
  if (error) throw error;
  return (data || []) as Property[];
}

export async function getDashboardData(propertyId: string) {
  const [floorsR, roomsR, bedsR, tenantsR, paymentsR, ticketsR, expensesR] = await Promise.all([
    supabase.from('floors').select('*').eq('property_id', propertyId).order('sort_order'),
    supabase.from('rooms').select('*').eq('property_id', propertyId).order('name'),
    supabase.from('beds').select('*').eq('property_id', propertyId).order('label'),
    supabase.from('tenants').select('*').eq('property_id', propertyId).order('full_name'),
    supabase.from('payments').select('*').eq('property_id', propertyId).order('month', { ascending: false }),
    supabase.from('maintenance_tickets').select('*').eq('property_id', propertyId).order('created_at', { ascending: false }),
    supabase.from('expenses').select('*').eq('property_id', propertyId).order('incurred_on', { ascending: false }),
  ]);
  if (floorsR.error) throw floorsR.error;
  if (roomsR.error) throw roomsR.error;
  if (bedsR.error) throw bedsR.error;
  if (tenantsR.error) throw tenantsR.error;
  if (paymentsR.error) throw paymentsR.error;
  if (ticketsR.error) throw ticketsR.error;
  if (expensesR.error) throw expensesR.error;
  return {
    floors: floorsR.data as Floor[],
    rooms: roomsR.data as Room[],
    beds: bedsR.data as Bed[],
    tenants: tenantsR.data as Tenant[],
    payments: paymentsR.data as Payment[],
    tickets: ticketsR.data as Ticket[],
    expenses: expensesR.data as Expense[],
  };
}

export async function markPaymentPaid(paymentId: string, mode: 'upi'|'cash'|'bank_transfer', amount: number) {
  const { error } = await supabase.from('payments').update({
    status: 'paid', mode, amount_paid: amount, paid_at: new Date().toISOString()
  }).eq('id', paymentId);
  if (error) throw error;
}

export async function createPayment(p: Omit<Payment,'id'|'created_at'|'paid_at'> & { paid_at?: string | null }) {
  const { data, error } = await supabase.from('payments').insert(p).select().single();
  if (error) throw error;
  return data as Payment;
}

export async function upsertPaymentForTenant(tenantId: string, propertyId: string, month: string, amountDue: number, amountPaid: number, mode: 'upi'|'cash'|'bank_transfer') {
  const status = amountPaid >= amountDue ? 'paid' : amountPaid > 0 ? 'partial' : 'pending';
  const { data, error } = await supabase.from('payments').upsert({
    tenant_id: tenantId, property_id: propertyId, month,
    amount_due: amountDue, amount_paid: amountPaid, status, mode,
    paid_at: status === 'paid' ? new Date().toISOString() : null,
  }, { onConflict: 'tenant_id,month' }).select().single();
  if (error) throw error;
  return data as Payment;
}

export async function listMeterReadings(propertyId: string, month: string): Promise<MeterReading[]> {
  const { data, error } = await supabase.from('meter_readings').select('*').eq('property_id', propertyId).eq('month', month);
  if (error) throw error;
  return data as MeterReading[];
}

export async function upsertMeterReading(payload: Omit<MeterReading,'id'|'created_at'>) {
  const { data, error } = await supabase.from('meter_readings').upsert(payload, { onConflict: 'room_id,month' }).select().single();
  if (error) throw error;
  return data as MeterReading;
}

export async function applyMeterToRent(propertyId: string, month: string, roomId: string, perTenantAmount: number, units: number) {
  // find active tenants in this room
  const { data: beds, error: bErr } = await supabase.from('beds').select('id').eq('room_id', roomId);
  if (bErr) throw bErr;
  const bedIds = (beds||[]).map((b:any)=>b.id);
  if (bedIds.length === 0) return { updated: 0 };
  const { data: tenants, error: tErr } = await supabase.from('tenants').select('*').eq('property_id', propertyId).in('bed_id', bedIds).in('status',['active','on_notice']);
  if (tErr) throw tErr;
  let updated = 0;
  for (const t of (tenants||[]) as Tenant[]) {
    const { data: existing } = await supabase.from('payments').select('*').eq('tenant_id', t.id).eq('month', month).maybeSingle();
    const baseRent = Number(existing?.amount_due ?? t.monthly_rent);
    // avoid double-adding: store electricity_amount; set amount_due = rent + electricity
    const rentOnly = Math.max(baseRent - Number(existing?.electricity_amount ?? 0), Number(t.monthly_rent));
    const amountDue = rentOnly + Number(perTenantAmount);
    const amountPaid = Number(existing?.amount_paid ?? 0);
    const status = amountPaid >= amountDue ? 'paid' : amountPaid > 0 ? 'partial' : (existing?.status ?? 'pending');
    const { error } = await supabase.from('payments').upsert({
      tenant_id: t.id, property_id: propertyId, month,
      amount_due: amountDue, amount_paid: amountPaid,
      electricity_amount: perTenantAmount,
      status,
      mode: existing?.mode ?? null,
      notes: `Rent + electricity (${units} units split)`,
    }, { onConflict: 'tenant_id,month' });
    if (error) throw error;
    updated++;
  }
  await supabase.from('meter_readings').update({ applied_to_rent: true }).eq('room_id', roomId).eq('month', month);
  return { updated };
}

export async function listComplaints(propertyId: string): Promise<Ticket[]> {
  const { data, error } = await supabase.from('maintenance_tickets').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Ticket[];
}

export async function createComplaint(payload: Partial<Ticket> & { property_id: string; title: string }) {
  const { data, error } = await supabase.from('maintenance_tickets').insert(payload).select().single();
  if (error) throw error;
  return data as Ticket;
}

export async function updateComplaint(id: string, patch: Partial<Ticket>) {
  const { data, error } = await supabase.from('maintenance_tickets').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Ticket;
}

export async function createSettlement(payload: Omit<DepositSettlement,'id'|'created_at'>) {
  const { data, error } = await supabase.from('deposit_settlements').insert(payload).select().single();
  if (error) throw error;
  return data as DepositSettlement;
}

export async function moveOutTenant(opts: { tenantId: string; propertyId: string; bedId: string | null; month: string; moveOutDate: string; noticeGiven: boolean; securityDeposit: number; unpaidRent: number; unpaidElectricity: number; damageDeduction: number; refundAmount: number; notes?: string }) {
  const { tenantId, propertyId, bedId, month, moveOutDate, noticeGiven, securityDeposit, unpaidRent, unpaidElectricity, damageDeduction, refundAmount, notes } = opts;
  // 1. settlement record
  const { error: sErr } = await supabase.from('deposit_settlements').insert({
    tenant_id: tenantId, property_id: propertyId, bed_id: bedId, move_out_date: moveOutDate, notice_given: noticeGiven,
    security_deposit: securityDeposit, unpaid_rent: unpaidRent, unpaid_electricity: unpaidElectricity,
    damage_deduction: damageDeduction, refund_amount: refundAmount, notes: notes || null
  });
  if (sErr) throw sErr;
  // 2. mark tenant past
  const { error: tErr } = await supabase.from('tenants').update({ status: 'past', move_out_date: moveOutDate, bed_id: null }).eq('id', tenantId);
  if (tErr) throw tErr;
  // 3. free bed
  if (bedId) {
    const { error: bErr } = await supabase.from('beds').update({ status: 'vacant' }).eq('id', bedId);
    if (bErr) throw bErr;
  }
  // 4. log refund as expense (money out) / or due adjustment; only if refund > 0
  if (refundAmount > 0) {
    const { error: eErr } = await supabase.from('expenses').insert({
      property_id: propertyId, category: 'deposit_refund', amount: refundAmount, incurred_on: moveOutDate,
      note: `Deposit refund for tenant ${tenantId.slice(0,8)}${notes ? ' - ' + notes : ''}`
    });
    if (eErr) throw eErr;
  }
  // 5. mark pending dues as settled in payments note (optional) - create a zeroing record if needed
  return { ok: true };
}

export async function listStaffMembers(propertyId: string): Promise<StaffMember[]> {
  const { data, error } = await supabase.from('staff_members').select('*').eq('property_id', propertyId).order('created_at');
  if (error) throw error;
  return data as StaffMember[];
}

export async function createStaffMember(payload: Omit<StaffMember,'id'|'created_at'>) {
  const { data, error } = await supabase.from('staff_members').insert(payload).select().single();
  if (error) throw error;
  return data as StaffMember;
}

export async function updateProperty(id: string, patch: Partial<Property>) {
  const { data, error } = await supabase.from('properties').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Property;
}

export async function getPropertyMeta(propertyId: string) {
  const { data, error } = await supabase.from('properties').select('*').eq('id', propertyId).single();
  if (error) throw error;
  return data as Property;
}

import type { TenantAccount, PaymentProof, MealPreference, Enquiry, TenantNotice } from './types';

export async function tenantLogin(phone: string, pin: string) {
  const res = await fetch('/api/portal/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ phone, pin }),
  });
  if (res.status === 401) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Login failed');
  return data as TenantAccount;
}
export async function getTenantPortalData(_tenantId?: string) {
  const res = await fetch('/api/portal/data', { cache: 'no-store' });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Not signed in');
    throw new Error('Failed to load portal data');
  }
  return res.json();
}
export async function createPaymentProof(payload: Omit<PaymentProof,'id'|'created_at'|'status'> & { status?: 'pending'|'approved'|'rejected' }) {
  const res = await fetch('/api/portal/proofs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not submit payment proof');
  return data.proof as PaymentProof;
}
export async function listPaymentProofs(propertyId: string) {
  const { data, error } = await supabase.from('payment_proofs').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as PaymentProof[];
}
export async function updatePaymentProof(id: string, patch: Partial<PaymentProof>) {
  const { data, error } = await supabase.from('payment_proofs').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as PaymentProof;
}
export async function createTenantNotice(payload: Pick<TenantNotice, 'preferred_move_out_date' | 'message'> | Omit<TenantNotice,'id'|'created_at'|'status'>) {
  const res = await fetch('/api/portal/notices', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      preferred_move_out_date: payload.preferred_move_out_date,
      message: payload.message,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not submit notice');
  return data.notice as TenantNotice;
}
export async function submitPortalComplaint(payload: { title: string; category: string; notes?: string | null }) {
  const res = await fetch('/api/portal/complaints', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not submit complaint');
  return data.ticket as Ticket;
}
export async function listTenantNotices(propertyId: string) {
  const { data, error } = await supabase.from('tenant_notices').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as TenantNotice[];
}
export async function ackTenantNotice(id: string) {
  const { error } = await supabase.from('tenant_notices').update({ status: 'acknowledged' }).eq('id', id);
  if (error) throw error;
}

export async function getMealPreferences(propertyId: string, date: string) {
  const { data, error } = await supabase.from('meal_preferences').select('*').eq('property_id', propertyId).eq('date', date);
  if (error) throw error;
  return data as MealPreference[];
}
export async function upsertMealPreference(payload: { property_id?: string; tenant_id?: string; date: string; breakfast: boolean; lunch: boolean; dinner: boolean }) {
  const res = await fetch('/api/portal/meal', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ date: payload.date, breakfast: payload.breakfast, lunch: payload.lunch, dinner: payload.dinner }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not update meal preference');
  return data.meal as MealPreference;
}

export async function listEnquiries(propertyId: string) {
  const { data, error } = await supabase.from('enquiries').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Enquiry[];
}
export async function createEnquiry(payload: Omit<Enquiry,'id'|'created_at'|'status'>) {
  const res = await fetch('/api/public/enquiry', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not send enquiry');
  return data as { id: string };
}
export async function updateEnquiry(id: string, patch: Partial<Enquiry>) {
  const { error } = await supabase.from('enquiries').update(patch).eq('id', id);
  if (error) throw error;
}

export async function getPropertyBySlug(slug: string) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slug);
  const columns = 'id, name, city, address, slug, public_description, description, cover_image_url, amenities, house_rules, maps_url, contact_phone, published, is_verified';
  const query = isUuid
    ? supabase.from('properties').select(columns).eq('id', slug)
    : supabase.from('properties').select(columns).eq('slug', slug);
  const { data, error } = await query.eq('published', true).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Property not found');
  return data as unknown as Property;
}
export async function getPublicPropertyData(propertyId: string) {
  const [roomsR, bedsR] = await Promise.all([
    supabase.from('rooms').select('id, property_id, name, room_type, monthly_rent, security_deposit').eq('property_id', propertyId),
    supabase.from('beds').select('id, property_id, room_id, label, status, monthly_rent, security_deposit').eq('property_id', propertyId),
  ]);
  if (roomsR.error) throw roomsR.error;
  if (bedsR.error) throw bedsR.error;
  return { rooms: roomsR.data as Room[], beds: bedsR.data as Bed[] };
}

import type { Visitor, VisitorLog, Task, Attendance, Announcement, Salary, Vendor, OrgMember } from './types';

// Visitors
export async function listVisitors(propertyId: string): Promise<Visitor[]> {
  const { data, error } = await supabase.from('visitors').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Visitor[];
}
export async function createVisitor(payload: Omit<Visitor, 'id' | 'created_at'> & { organization_id?: string | null }) {
  const { data, error } = await supabase.from('visitors').insert(payload).select().single();
  if (error) throw error;
  return data as Visitor;
}
export async function listVisitorLogs(propertyId: string): Promise<VisitorLog[]> {
  const { data, error } = await supabase.from('visitor_logs').select('*').eq('property_id', propertyId).order('entered_at', { ascending: false });
  if (error) throw error;
  return data as VisitorLog[];
}
export async function createVisitorLog(payload: Omit<VisitorLog, 'id'> & { organization_id?: string | null }) {
  const { data, error } = await supabase.from('visitor_logs').insert(payload).select().single();
  if (error) throw error;
  return data as VisitorLog;
}
export async function updateVisitorLog(id: string, patch: Partial<VisitorLog>) {
  const { data, error } = await supabase.from('visitor_logs').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as VisitorLog;
}

// Tasks
export async function listTasks(propertyId: string): Promise<Task[]> {
  const { data, error } = await supabase.from('tasks').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Task[];
}
export async function createTask(payload: Omit<Task, 'id' | 'created_at'> & { organization_id?: string | null }) {
  const { data, error } = await supabase.from('tasks').insert(payload).select().single();
  if (error) throw error;
  return data as Task;
}
export async function updateTask(id: string, patch: Partial<Task>) {
  const { data, error } = await supabase.from('tasks').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Task;
}

// Attendance
export async function listAttendance(staffId: string, month?: string): Promise<Attendance[]> {
  let q = supabase.from('attendance').select('*').eq('staff_id', staffId).order('day', { ascending: false });
  if (month) {
    const start = month + '-01';
    const end = new Date(month + '-01');
    end.setMonth(end.getMonth() + 1);
    q = q.gte('day', start).lt('day', end.toISOString().slice(0,10));
  }
  const { data, error } = await q;
  if (error) throw error;
  return data as Attendance[];
}
export async function upsertAttendance(payload: Omit<Attendance, 'id' | 'created_at'> & { organization_id?: string | null }) {
  const { data, error } = await supabase.from('attendance').upsert(payload, { onConflict: 'staff_id,day' }).select().single();
  if (error) throw error;
  return data as Attendance;
}

// Announcements
export async function listAnnouncements(propertyId: string): Promise<Announcement[]> {
  const { data, error } = await supabase.from('announcements').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Announcement[];
}
export async function createAnnouncement(payload: Omit<Announcement, 'id' | 'created_at'> & { organization_id?: string | null }) {
  const { data, error } = await supabase.from('announcements').insert(payload).select().single();
  if (error) throw error;
  return data as Announcement;
}
export async function updateAnnouncement(id: string, patch: Partial<Announcement>) {
  const { data, error } = await supabase.from('announcements').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Announcement;
}

// Payroll - Salaries
export async function listSalaries(staffId: string): Promise<Salary[]> {
  const { data, error } = await supabase.from('salaries').select('*').eq('staff_id', staffId).order('month', { ascending: false });
  if (error) throw error;
  return data as Salary[];
}
export async function createSalary(payload: Omit<Salary, 'id' | 'created_at'> & { organization_id?: string | null }) {
  const { data, error } = await supabase.from('salaries').insert(payload).select().single();
  if (error) throw error;
  return data as Salary;
}
export async function updateSalary(id: string, patch: Partial<Salary>) {
  const { data, error } = await supabase.from('salaries').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Salary;
}

// Vendors
export async function listVendors(orgId: string): Promise<Vendor[]> {
  if (!orgId) return [];
  const { data, error } = await supabase.from('vendors').select('*').eq('organization_id', orgId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Vendor[];
}
export async function createVendor(payload: Omit<Vendor, 'id'> & { organization_id: string }) {
  const { data, error } = await supabase.from('vendors').insert(payload).select().single();
  if (error) throw error;
  return data as Vendor;
}
export async function updateVendor(id: string, patch: Partial<Vendor>) {
  const { data, error } = await supabase.from('vendors').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Vendor;
}

// Org Members (using profiles + organization_members)
export async function listOrgMembers(orgId: string): Promise<OrgMember[]> {
  const { data, error } = await supabase.rpc('list_org_members', { org: orgId });
  if (error) throw error;
  const roleMap: Record<string, OrgMember['role']> = {
    owner: 'Owner', super_admin: 'Owner', property_manager: 'Manager',
    accountant: 'Accountant', receptionist: 'Warden', maintenance_staff: 'Warden',
  };
  return (data || []).map((m: any) => ({
    id: m.id,
    name: m.full_name || m.email || 'Team member',
    email: m.email || '',
    role: roleMap[m.role] || 'Manager',
    last_active: m.created_at,
    status: m.status === 'active' ? 'active' : 'invited',
  })) as OrgMember[];
}
export async function inviteOrgMember(orgId: string, email: string, role: OrgMember['role']) {
  const roleMap: Record<OrgMember['role'], string> = {
    Owner: 'owner', Manager: 'property_manager', Warden: 'receptionist', Accountant: 'accountant',
  };
  const token = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const { error } = await supabase.from('invitations').insert({
    organization_id: orgId,
    email: email.trim().toLowerCase(),
    role: roleMap[role] || 'property_manager',
    token,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) throw error;
  return { success: true };
}


export async function listDepositSettlements(propertyId: string): Promise<DepositSettlement[]> {
  const { data, error } = await supabase.from('deposit_settlements').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as DepositSettlement[];
}





export async function listBookingRequests(propertyId: string): Promise<BookingRequest[]> {
  const { data, error } = await supabase.from('booking_requests').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as BookingRequest[];
}
export async function createBookingRequest(payload: Omit<BookingRequest, 'id' | 'created_at' | 'status'>) {
  const { data, error } = await supabase.from('booking_requests').insert({ ...payload, status: 'pending' }).select().single();
  if (error) throw error;
  return data as BookingRequest;
}
export async function updateBookingRequest(id: string, patch: Partial<BookingRequest>) {
  const { data, error } = await supabase.from('booking_requests').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as BookingRequest;
}

export async function listVisits(propertyId: string): Promise<Visit[]> {
  const { data, error } = await supabase.from('property_visits').select('*').eq('property_id', propertyId).order('visit_at', { ascending: false });
  if (error) throw error;
  return data as Visit[];
}
export async function createVisit(payload: Omit<Visit, 'id'>) {
  const { data, error } = await supabase.from('property_visits').insert(payload).select().single();
  if (error) throw error;
  return data as Visit;
}
export async function updateVisit(id: string, patch: Partial<Visit>) {
  const { data, error } = await supabase.from('property_visits').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Visit;
}

export async function listCheckflows(propertyId: string): Promise<Checkflow[]> {
  const { data, error } = await supabase.from('checkflows').select('*').eq('property_id', propertyId).order('date', { ascending: false });
  if (error) throw error;
  return data as Checkflow[];
}
export async function createCheckflow(payload: Omit<Checkflow, 'id'>) {
  const { data, error } = await supabase.from('checkflows').insert(payload).select().single();
  if (error) throw error;
  return data as Checkflow;
}
export async function updateCheckflow(id: string, patch: Partial<Checkflow>) {
  const { data, error } = await supabase.from('checkflows').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Checkflow;
}
