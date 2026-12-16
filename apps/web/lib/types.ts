export type Property = { id: string; name: string; city: string; address: string | null; organization_id?: string | null; owner_upi_id?: string | null; owner_name?: string | null; owner_pan?: string | null; receipt_prefix?: string | null; slug?: string | null; public_description?: string | null; amenities?: string[] | null; house_rules?: string | null; maps_url?: string | null; cover_image_url?: string | null; contact_phone?: string | null; breakfast_cutoff?: string | null; lunch_cutoff?: string | null; dinner_cutoff?: string | null };
export type Floor = { id: string; property_id: string; name: string; sort_order: number };
export type Room = { id: string; property_id: string; floor_id: string; name: string; room_type: 'single'|'double'|'triple'; monthly_rent: number; security_deposit: number };
export type Bed = { id: string; property_id: string; room_id: string; label: string; status: 'vacant'|'occupied'|'notice'|'reserved'; monthly_rent: number | null; security_deposit: number | null };
export type Tenant = { id: string; property_id: string; bed_id: string | null; full_name: string; phone: string | null; email: string | null; id_proof_type: string | null; id_proof_number: string | null; kyc_status: 'pending'|'verified'|'rejected'; move_in_date: string | null; move_out_date: string | null; notice_date: string | null; rent_due_day: number; monthly_rent: number; security_deposit: number; status: 'active'|'on_notice'|'past'; father_name?: string | null; permanent_address?: string | null; aadhaar_number?: string | null; agreement_url?: string | null };
export type Payment = { id: string; property_id: string; tenant_id: string; month: string; amount_due: number; amount_paid: number; status: 'paid'|'pending'|'overdue'|'partial'; mode: 'upi'|'cash'|'bank_transfer' | null; paid_at: string | null; notes: string | null; electricity_amount?: number; receipt_number?: string | null; transaction_id?: string | null };
export type Expense = { id: string; property_id: string; category: string; amount: number; incurred_on: string; note: string | null };
export type Ticket = { id: string; property_id: string; room_id: string | null; bed_id: string | null; tenant_id: string | null; title: string; status: 'open'|'in_progress'|'resolved'; priority: 'low'|'medium'|'high'; created_at: string; category?: string | null; assigned_to?: string | null; notes?: string | null; reported_at?: string | null; resolved_at?: string | null };
export type MeterReading = { id: string; property_id: string; room_id: string; month: string; previous_reading: number; current_reading: number; rate_per_unit: number; units: number; total_amount: number; split_count: number; per_tenant_amount: number; applied_to_rent: boolean; created_at: string };
export type DepositSettlement = { id: string; property_id: string; tenant_id: string; bed_id: string | null; move_out_date: string; notice_given: boolean; security_deposit: number; unpaid_rent: number; unpaid_electricity: number; damage_deduction: number; refund_amount: number; notes: string | null; created_at: string; status: "held" | "due" | "settled"; };
export type StaffMember = { id: string; property_id: string | null; name: string; phone: string | null; role: 'owner'|'warden'; pin: string | null; created_at: string };

export type BedWithTenant = Bed & { tenant: Tenant | null; room: Room; floor: Floor; payment: Payment | null };
export type TenantAccount = { id: string; tenant_id: string; property_id: string; phone: string; pin: string; created_at: string };
export type PaymentProof = { id: string; property_id: string; tenant_id: string; payment_id: string | null; month: string; amount: number; utr: string | null; screenshot_url: string | null; status: 'pending'|'approved'|'rejected'; note: string | null; created_at: string };
export type MealPreference = { id: string; property_id: string; tenant_id: string; date: string; breakfast: boolean; lunch: boolean; dinner: boolean; updated_at: string };
export type Enquiry = { id: string; property_id: string; name: string; phone: string; message: string | null; preferred_visit_date: string | null; status: 'new'|'contacted'|'converted'|'closed'; created_at: string };
export type TenantNotice = { id: string; property_id: string; tenant_id: string; preferred_move_out_date: string; message: string | null; status: 'pending'|'acknowledged'; created_at: string };

export type Visitor = { id: string; property_id: string; name: string; phone: string | null; tenant_id?: string | null; created_at: string };
export type VisitorLog = { id: string; property_id: string; visitor_id: string; entered_at: string; exited_at: string | null; purpose: string | null };
export type Task = { id: string; property_id: string | null; title: string; status: 'open'|'in_progress'|'done'|'cancelled'; assigned_to: string | null; due_at: string | null; created_at: string; category?: string | null; priority?: 'low'|'medium'|'high'; assignee?: string; };
export type Attendance = { id: string; staff_id: string; day: string; status: 'present'|'absent'|'leave'; created_at: string };
export type Announcement = { id: string; property_id: string | null; title: string; body: string; audience: "All tenants" | "Floor 1" | "Floor 2" | "Staff"; pinned: boolean; created_by: string | null; created_at: string; status: "published" | "draft"; };
export type Salary = { id: string; staff_id: string; month: string; amount: number; status: 'paid'|'pending'; created_at: string };
export type Vendor = { id: string; name: string; phone: string | null; monthly_spend: number; status: 'active'|'paused'; category: string };
export type OrgMember = { id: string; name: string; email: string; role: 'Owner'|'Manager'|'Warden'|'Accountant'; last_active: string; status: 'active'|'invited' };

export type BookingRequest = {
  id: string;
  property_id: string;
  name: string;
  phone: string;
  room: string;
  bed: string;
  move_in: string;
  months: number;
  status: "pending" | "approved" | "declined";
  created_at: string;
  note?: string;
};

export type Visit = {
  id: string;
  property_id: string;
  name: string;
  phone: string;
  visit_at: string;
  status: "scheduled" | "completed" | "cancelled";
};

export type Checkflow = {
  id: string;
  property_id: string;
  tenant_id: string;
  room_id: string;
  bed_id: string;
  date: string;
  type: "check-in" | "check-out";
  deposit: number;
  dues: number;
  status: "pending" | "done";
};
