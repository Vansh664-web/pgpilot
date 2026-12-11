import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceDb } from "@/lib/ai/scope";

export type BookingRow = {
  id: string;
  property_id: string;
  bed_id: string | null;
  full_name: string;
  phone: string | null;
  status: string;
  move_in_date: string | null;
  monthly_rent: number | null;
  deposit: number | null;
  reservation_expires_at: string | null;
  payment_status: string;
  created_at: string;
};

const MESSAGES: Record<string, string> = {
  BED_OCCUPIED: "This bed already has an active tenant.",
  BED_RESERVED: "Someone else is holding this bed right now.",
  BED_NOT_FOUND: "That bed is not part of this property.",
  PROPERTY_NOT_FOUND: "Property not found.",
  BOOKING_NOT_FOUND: "Booking not found.",
  BOOKING_NOT_CONFIRMED: "Payment must be confirmed before check-in.",
  INVALID_STATE: "This booking is not in a state that allows that action.",
  NOT_ALLOWED: "You do not have permission for this action.",
  NO_ACTIVE_STAY: "There is no active stay for this booking.",
  NAME_REQUIRED: "Tenant name is required.",
};

export function bookingError(error: unknown) {
  const code = error instanceof Error ? error.message : String(error || "BOOKING_FAILED");
  const message = MESSAGES[code] || code;
  const status = code === "NOT_ALLOWED" ? 403 : code.includes("NOT_FOUND") ? 404 : code === "INVALID_STATE" || code.startsWith("BED_") || code === "BOOKING_NOT_CONFIRMED" || code === "NO_ACTIVE_STAY" ? 409 : 500;
  return NextResponse.json({ error: message, code }, { status });
}

export function engineDb(): SupabaseClient | null {
  return serviceDb();
}

export async function bookingFor(db: SupabaseClient, id: string): Promise<BookingRow | null> {
  const { data } = await db.from("bookings").select("*").eq("id", id).maybeSingle();
  return (data as BookingRow) || null;
}

export function canManage(scope: { role: string; propertyIds: string[] }, propertyId: string): boolean {
  return ["owner", "manager", "staff"].includes(scope.role) && scope.propertyIds.includes(propertyId);
}
