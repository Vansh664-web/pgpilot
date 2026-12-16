import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { verifyRazorpaySignature } from "@/lib/payments/signature";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret not configured" }, { status: 503 });
  if (!verifyRazorpaySignature(raw, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(raw);
  const eventId = asString(event?.payload?.payment?.entity?.id)
    || asString(event?.payload?.subscription?.entity?.id)
    || asString(event?.id)
    || randomUUID();
  const eventType = asString(event?.event) || "unknown";

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });

  // Insert once; ignore duplicate deliveries.
  await db.from("webhook_events").upsert(
    { provider: "razorpay", event_id: eventId, event_type: eventType, payload: event, processed_at: null },
    { onConflict: "provider,event_id", ignoreDuplicates: true }
  );

  // Claim atomically. Only one request gets a row back.
  const { data: claim, error: claimError } = await db
    .from("webhook_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("provider", "razorpay")
    .eq("event_id", eventId)
    .is("processed_at", null)
    .select("id")
    .maybeSingle();

  if (claimError) return NextResponse.json({ error: claimError.message }, { status: 500 });
  if (!claim) return NextResponse.json({ ok: true, duplicate: true });

  try {
    const notes = event?.payload?.payment?.entity?.notes || event?.payload?.subscription?.entity?.notes || {};

    // SaaS subscription payments
    const ownerKey = asString(notes?.owner_key);
    const planId = asString(notes?.plan_id);
    if (notes?.type === "saas_subscription" && ownerKey && planId) {
      await db.from("subscriptions").upsert({
        owner_key: ownerKey,
        plan_id: planId,
        status: "active",
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(),
      }, { onConflict: "owner_key" });
    }

    // Tenant rent payment link
    const tenantId = asString(notes?.tenant_id);
    const month = asString(notes?.month);
    if (notes?.type === "rent_payment" && tenantId && month) {
      const amount = Number(event?.payload?.payment?.entity?.amount || 0) / 100;
      const propertyId = asString(notes?.property_id);
      const { data: existingPay } = await db
        .from("payments")
        .select("id, amount_due")
        .eq("tenant_id", tenantId)
        .eq("month", month)
        .maybeSingle();

      const row = {
        tenant_id: tenantId,
        property_id: propertyId,
        month,
        amount_due: Number(existingPay?.amount_due || amount),
        amount_paid: amount,
        status: "paid" as const,
        mode: "upi" as const,
        paid_at: new Date().toISOString(),
        transaction_id: asString(event?.payload?.payment?.entity?.id),
      };

      const write = existingPay?.id
        ? await db.from("payments").update(row).eq("id", existingPay.id)
        : await db.from("payments").insert(row);
      if (write.error) throw write.error;
    }

    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Webhook processing failed";
    // Allow a retry by releasing the claim when side effects failed.
    await db.from("webhook_events").update({ processed_at: null }).eq("provider", "razorpay").eq("event_id", eventId);
    console.error("razorpay webhook processing failed", { eventId, message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
