import { NextResponse } from "next/server";
import { requireStudioUser } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireStudioUser(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const razorpayKeyId = typeof body.razorpayKeyId === "string" ? body.razorpayKeyId.trim() : "";
  const razorpayKeySecret = typeof body.razorpayKeySecret === "string" ? body.razorpayKeySecret.trim() : "";
  const razorpayWebhookSecret = typeof body.razorpayWebhookSecret === "string" ? body.razorpayWebhookSecret.trim() : "";

  if (!razorpayKeyId || !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(razorpayKeyId)) {
    return NextResponse.json({ error: "Valid Razorpay key ID is required" }, { status: 400 });
  }

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });

  const { error } = await db.from("owner_payment_settings").upsert({
    owner_key: auth.user.id,
    razorpay_key_id: razorpayKeyId,
    razorpay_key_secret: razorpayKeySecret || null,
    razorpay_webhook_secret: razorpayWebhookSecret || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "owner_key" });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
