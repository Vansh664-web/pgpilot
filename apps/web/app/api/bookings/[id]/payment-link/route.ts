import { NextResponse } from "next/server";
import { resolveScope } from "@/lib/ai/scope";
import { bookingError, bookingFor, canManage, engineDb } from "@/lib/bookings/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Step 8 of the booking flow: create a gateway payment link after owner approval. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = engineDb();
  if (!db) return NextResponse.json({ error: "ENGINE_NOT_CONFIGURED" }, { status: 503 });

  const scope = await resolveScope(req, { surface: "owner" });
  if (scope.mode !== "live" || !scope.userId) {
    return NextResponse.json({ error: "Sign in to create a payment link." }, { status: 401 });
  }

  const booking = await bookingFor(db, id);
  if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  if (!canManage(scope, booking.property_id)) {
    return NextResponse.json({ error: "You do not have permission for this property." }, { status: 403 });
  }
  if (!["approved"].includes(booking.status)) {
    return NextResponse.json({ error: "Approve the booking before requesting payment." }, { status: 409 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json({ error: "Razorpay keys are not configured." }, { status: 400 });
  }

  const amount = Number(booking.monthly_rent || 0) + Number(booking.deposit || 0);
  if (amount <= 0) return NextResponse.json({ error: "Booking has no payable amount." }, { status: 409 });

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const resp = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${auth}` },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: "INR",
        description: `Booking ${booking.full_name} · first rent + deposit`,
        customer: {
          name: booking.full_name,
          contact: (booking.phone || "").replace(/\D/g, "").slice(-10) || undefined,
        },
        notify: { sms: true, whatsapp: true },
        notes: { type: "booking_payment", booking_id: booking.id },
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await resp.json().catch(() => ({}))) as { short_url?: string; id?: string; error?: { description?: string } };
    if (!resp.ok || !data.short_url) {
      return NextResponse.json({ error: data.error?.description || "Gateway error" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, url: data.short_url, amount, providerOrderId: data.id });
  } catch (error) {
    return bookingError(error);
  }
}
