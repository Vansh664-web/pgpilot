import type { SupabaseClient } from "@supabase/supabase-js";

export const PORTAL_PROPERTY_COLUMNS =
  "id, name, city, address, owner_upi_id, owner_name, contact_phone, breakfast_cutoff, lunch_cutoff, dinner_cutoff";

/** Current date in IST as YYYY-MM-DD. */
export function istDateString(date = new Date()): string {
  const ist = new Date(date.getTime() + (5 * 60 + 30) * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function istHour(date = new Date()): number {
  return new Date(date.getTime() + (5 * 60 + 30) * 60 * 1000).getUTCHours();
}

export async function loadTenantRecord(db: SupabaseClient, tenantId: string) {
  const { data, error } = await db.from("tenants").select("*").eq("id", tenantId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function loadPortalData(db: SupabaseClient, tenantId: string) {
  const tenant = await loadTenantRecord(db, tenantId);
  if (!tenant) return null;

  const today = istDateString();
  const [propertyR, paymentsR, proofsR, ticketsR, noticesR, mealR] = await Promise.all([
    db.from("properties").select(PORTAL_PROPERTY_COLUMNS).eq("id", tenant.property_id).maybeSingle(),
    db.from("payments").select("*").eq("tenant_id", tenantId).order("month", { ascending: false }),
    db.from("payment_proofs").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }),
    db.from("maintenance_tickets").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }),
    db.from("tenant_notices").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }),
    db.from("meal_preferences").select("*").eq("tenant_id", tenantId).eq("date", today).maybeSingle(),
  ]);

  if (propertyR.error) throw propertyR.error;
  if (paymentsR.error) throw paymentsR.error;
  if (proofsR.error) throw proofsR.error;
  if (ticketsR.error) throw ticketsR.error;
  if (noticesR.error) throw noticesR.error;

  let bed: any = null;
  let room: any = null;
  if (tenant.bed_id) {
    const { data: bedData } = await db.from("beds").select("*").eq("id", tenant.bed_id).maybeSingle();
    bed = bedData ?? null;
    if (bedData?.room_id) {
      const { data: roomData } = await db.from("rooms").select("*").eq("id", bedData.room_id).maybeSingle();
      room = roomData ?? null;
    }
  }

  return {
    tenant,
    property: propertyR.data,
    room,
    bed,
    payments: paymentsR.data ?? [],
    proofs: proofsR.data ?? [],
    tickets: ticketsR.data ?? [],
    notices: noticesR.data ?? [],
    meal: mealR.error ? null : mealR.data ?? null,
  };
}
