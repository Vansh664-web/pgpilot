import { NextResponse } from "next/server";
import crypto from "crypto";
import { engineDb } from "@/lib/bookings/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Gateway webhook for booking payments.
 * The backend, not the frontend, decides that a booking is paid.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });

  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  if (!signature || expected.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(raw) as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; amount?: number; notes?: Record<string, string>; status?: string } } };
  };
  const payment = event.payload?.payment?.entity;
  const notes = payment?.notes || {};
  if (notes.type !== "booking_payment" || !notes.booking_id || !payment?.id) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const db = engineDb();
  if (!db) return NextResponse.json({ error: "Database not configured" }, { status: 503 });

  if (event.event === "payment.failed") {
    await db.from("booking_payments").upsert(
      {
        booking_id: notes.booking_id,
        provider: "razorpay",
        provider_payment_id: payment.id,
        amount: Number(payment.amount || 0) / 100,
        status: "failed",
        payload: event,
      },
      { onConflict: "provider,provider_payment_id" }
    );
    return NextResponse.json({ ok: true });
  }

  try {
    const { error } = await db.rpc("confirm_booking_payment", {
      p_booking_id: notes.booking_id,
      p_provider: "razorpay",
      p_provider_payment_id: payment.id,
      p_amount: Number(payment.amount || 0) / 100,
      p_payload: event,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Confirmation failed" }, { status: 500 });
  }
}
