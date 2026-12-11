import { NextResponse } from "next/server";
import { bookingError, engineDb } from "@/lib/bookings/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public booking request. Never trusts a client-supplied status or amount:
 * the database resolves rent from the bed and reserves inventory atomically.
 */
export async function POST(req: Request) {
  const db = engineDb();
  if (!db) return NextResponse.json({ error: "ENGINE_NOT_CONFIGURED" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as {
    propertyId?: string;
    bedId?: string;
    fullName?: string;
    phone?: string;
    moveIn?: string;
    months?: number;
  };

  if (!body.propertyId || !body.bedId || !body.fullName?.trim()) {
    return NextResponse.json({ error: "propertyId, bedId and fullName are required" }, { status: 400 });
  }

  const idempotencyKey = req.headers.get("idempotency-key") || crypto.randomUUID();
  const holdMinutes = Math.min(Math.max(Number(req.headers.get("x-hold-minutes") || 30), 5), 120);

  try {
    const { data, error } = await db.rpc("create_booking_request", {
      p_property_id: body.propertyId,
      p_bed_id: body.bedId,
      p_full_name: body.fullName.trim().slice(0, 80),
      p_phone: (body.phone || "").trim().slice(0, 20),
      p_move_in: body.moveIn || new Date().toISOString().slice(0, 10),
      p_months: Number(body.months || 6),
      p_idempotency_key: idempotencyKey,
      p_hold_minutes: holdMinutes,
    });
    if (error) return bookingError(new Error(error.message));

    const booking = data as {
      id: string; status: string; reservation_expires_at: string; monthly_rent: number; deposit: number;
    };
    return NextResponse.json({
      ok: true,
      booking: {
        id: booking.id,
        status: booking.status,
        expiresAt: booking.reservation_expires_at,
        rent: Number(booking.monthly_rent || 0),
        deposit: Number(booking.deposit || 0),
      },
      idempotencyKey,
    });
  } catch (error) {
    return bookingError(error);
  }
}
