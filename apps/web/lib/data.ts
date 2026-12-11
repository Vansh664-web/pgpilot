import { supabase } from './supabase/client';
import type { Property, Floor, Room, Bed, Tenant, Payment, Expense, Ticket, MeterReading, DepositSettlement, StaffMember } from './types';

export async function listProperties(): Promise<Property[]> {
  const { data, error } = await supabase.from('properties').select('*').order('created_at');
  if (error) throw error;
  return data as Property[];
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
  const { data, error } = await supabase.from('tenant_accounts').select('*').eq('phone', phone).eq('pin', pin).maybeSingle();
  if (error) throw error;
  return data as TenantAccount | null;
}
export async function getTenantPortalData(tenantId: string) {
  const { data: tenant, error: tErr } = await supabase.from('tenants').select('*').eq('id', tenantId).single();
  if (tErr) throw tErr;
  const { data: payments, error: pErr } = await supabase.from('payments').select('*').eq('tenant_id', tenantId).order('month', { ascending: false });
  if (pErr) throw pErr;
  const { data: proofs, error: prErr } = await supabase.from('payment_proofs').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false });
  if (prErr) throw prErr;
  const { data: tickets, error: tkErr } = await supabase.from('maintenance_tickets').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false });
  if (tkErr) throw tkErr;
  const { data: notices, error: nErr } = await supabase.from('tenant_notices').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false });
  if (nErr) throw nErr;
  const t = tenant as Tenant;
  const { data: property } = await supabase.from('properties').select('*').eq('id', t.property_id).single();
  let room = null, bed = null;
  if (t.bed_id) {
    const { data: bedData } = await supabase.from('beds').select('*').eq('id', t.bed_id).maybeSingle();
    bed = bedData;
    if (bedData?.room_id) { const { data: roomData } = await supabase.from('rooms').select('*').eq('id', bedData.room_id).maybeSingle(); room = roomData; }
  }
  return { tenant: t, property: property as Property, room, bed, payments: payments as Payment[], proofs: proofs as PaymentProof[], tickets: tickets as Ticket[], notices: notices as TenantNotice[] };
}
export async function createPaymentProof(payload: Omit<PaymentProof,'id'|'created_at'|'status'> & { status?: 'pending'|'approved'|'rejected' }) {
  const { data, error } = await supabase.from('payment_proofs').insert({ ...payload, status: payload.status || 'pending' }).select().single();
  if (error) throw error;
  return data as PaymentProof;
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
export async function createTenantNotice(payload: Omit<TenantNotice,'id'|'created_at'|'status'>) {
  const { data, error } = await supabase.from('tenant_notices').insert({ ...payload, status: 'pending' }).select().single();
  if (error) throw error;
  return data as TenantNotice;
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
export async function upsertMealPreference(payload: { property_id: string; tenant_id: string; date: string; breakfast: boolean; lunch: boolean; dinner: boolean }) {
  const { data, error } = await supabase.from('meal_preferences').upsert({ ...payload, updated_at: new Date().toISOString() }, { onConflict: 'tenant_id,date' }).select().single();
  if (error) throw error;
  return data as MealPreference;
}

export async function listEnquiries(propertyId: string) {
  const { data, error } = await supabase.from('enquiries').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Enquiry[];
}
export async function createEnquiry(payload: Omit<Enquiry,'id'|'created_at'|'status'>) {
  const { data, error } = await supabase.from('enquiries').insert({ ...payload, status: 'new' }).select().single();
  if (error) throw error;
  return data as Enquiry;
}
export async function updateEnquiry(id: string, patch: Partial<Enquiry>) {
  const { error } = await supabase.from('enquiries').update(patch).eq('id', id);
  if (error) throw error;
}

export async function getPropertyBySlug(slug: string) {
  const { data, error } = await supabase.from('properties').select('*').eq('slug', slug).single();
  if (error) throw error;
  return data as Property;
}
export async function getPublicPropertyData(propertyId: string) {
  const [roomsR, bedsR] = await Promise.all([
    supabase.from('rooms').select('*').eq('property_id', propertyId),
    supabase.from('beds').select('*').eq('property_id', propertyId),
  ]);
  if (roomsR.error) throw roomsR.error;
  if (bedsR.error) throw bedsR.error;
  return { rooms: roomsR.data as Room[], beds: bedsR.data as Bed[] };
}
