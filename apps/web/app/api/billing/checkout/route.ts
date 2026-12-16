import { NextResponse } from "next/server";
import { requireStudioUser } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLAN_AMOUNTS: Record<string, number> = { pro: 69900, enterprise: 199900 }; // paise

export async function POST(req: Request) {
  const auth = await requireStudioUser(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({} as { planId?: unknown }));
  const planId = typeof body.planId === "string" ? body.planId.toLowerCase() : "";
  if (!["starter", "pro", "enterprise"].includes(planId)) {
    return NextResponse.json({ error: "Invalid planId" }, { status: 400 });
  }

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });

  const ownerKey = auth.user.id;
  const upsertBase = { owner_key: ownerKey, owner_profile_id: auth.user.id, plan_id: planId };

  if (planId === "starter") {
    const { error } = await db.from("subscriptions").upsert({ ...upsertBase, status: "active" }, { onConflict: "owner_key" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: "Starter activated" });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const { error } = await db.from("subscriptions").upsert(
      { ...upsertBase, status: "trialing", trial_ends_at: new Date(Date.now() + 14 * 86400000).toISOString() },
      { onConflict: "owner_key" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: "Razorpay not configured on server. 14-day trial activated; connect Razorpay to collect subscription payments." });
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const resp = await fetch("https://api.razorpay.com/v1/subscriptions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${authHeader}` },
    body: JSON.stringify({
      plan_id: process.env[`RAZORPAY_PLAN_${planId.toUpperCase()}`] || undefined,
      customer_notify: 1,
      total_count: 12,
      notes: { owner_key: ownerKey, plan_id: planId, type: "saas_subscription" },
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    // Fallback: create a payment link for one month.
    const linkResp = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${authHeader}` },
      body: JSON.stringify({
        amount: PLAN_AMOUNTS[planId] || 69900,
        currency: "INR",
        description: `PGPilot ${planId} plan`,
        notes: { owner_key: ownerKey, plan_id: planId, type: "saas_subscription" },
      }),
    });
    const link = await linkResp.json().catch(() => ({}));
    if (!linkResp.ok) return NextResponse.json({ error: link.error?.description || "Razorpay error" }, { status: 502 });
    await db.from("subscriptions").upsert({ ...upsertBase, status: "past_due" }, { onConflict: "owner_key" });
    return NextResponse.json({ ok: true, url: link.short_url });
  }

  await db.from("subscriptions").upsert(
    { ...upsertBase, status: "trialing", razorpay_subscription_id: data.id },
    { onConflict: "owner_key" }
  );
  return NextResponse.json({ ok: true, subscriptionId: data.id, url: data.short_url || null, message: "Subscription created. Complete payment in Razorpay." });
}
