import { NextResponse } from "next/server";
import { resolveScope } from "@/lib/ai/scope";
import { bookingError, bookingFor, canManage, engineDb } from "@/lib/bookings/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { approve?: boolean; reason?: string };
  const db = engineDb();
  if (!db) return NextResponse.json({ error: "ENGINE_NOT_CONFIGURED" }, { status: 503 });

  const scope = await resolveScope(req, { surface: "owner" });
  if (scope.mode !== "live" || !scope.userId) {
    return NextResponse.json({ error: "Sign in to decide bookings." }, { status: 401 });
  }

  const booking = await bookingFor(db, id);
  if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  if (!canManage(scope, booking.property_id)) {
    return NextResponse.json({ error: "You do not have permission for this property." }, { status: 403 });
  }

  try {
    const { data, error } = await db.rpc("decide_booking", {
      p_booking_id: id,
      p_actor_id: scope.userId,
      p_approve: body.approve === true,
      p_reason: body.reason || null,
    });
    if (error) return bookingError(new Error(error.message));
    return NextResponse.json({ ok: true, booking: data });
  } catch (error) {
    return bookingError(error);
  }
}
