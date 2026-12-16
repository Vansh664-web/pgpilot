import { NextResponse } from "next/server";
import { timingSafeStringEqual } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";
import { hmacSha256Hex } from "@/lib/payments/signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Verifies signature ONLY. Payment status is finalized by webhook.
export async function POST(req: Request) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json().catch(() => ({}));
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return NextResponse.json({ error: "Missing payment verification fields" }, { status: 400 });
  }
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return NextResponse.json({ error: "Server not configured" }, { status: 503 });
  const expected = hmacSha256Hex(`${razorpay_order_id}|${razorpay_payment_id}`, secret);
  const valid = timingSafeStringEqual(expected, String(razorpay_signature));
  if (!valid) return NextResponse.json({ ok: false, verified: false, error: "Invalid signature" }, { status: 400 });

  // Record verification event (idempotent). Do NOT mark business payment paid here.
  const db = serviceClient();
  if (db) {
    await db.from("webhook_events").upsert({
      provider: "razorpay",
      event_id: `verify_${String(razorpay_payment_id)}`,
      event_type: "payment.signature_verified",
      payload: { razorpay_order_id, razorpay_payment_id },
    }, { onConflict: "provider,event_id", ignoreDuplicates: true });
  }
  return NextResponse.json({ ok: true, verified: true, status: "signature_verified_await_webhook" });
}
