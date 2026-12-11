import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const PLAN_AMOUNTS: Record<string, number> = { pro: 69900, enterprise: 199900 }; // paise

export async function POST(req: Request) {
  const { planId, ownerKey } = await req.json().catch(() => ({}));
  if (!planId || !ownerKey) return NextResponse.json({ error: 'planId and ownerKey required' }, { status: 400 });
  if (planId === 'starter') {
    return NextResponse.json({ ok: true, message: 'Starter activated' });
  }
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const db = createClient(url, service || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

  if (!keyId || !keySecret) {
    // No Razorpay configured: mark pending upgrade intent (manual/offline onboarding friendly)
    await db.from('subscriptions').upsert({ owner_key: ownerKey, plan_id: planId, status: 'trialing', trial_ends_at: new Date(Date.now() + 14*86400000).toISOString() }, { onConflict: 'owner_key' });
    return NextResponse.json({ ok: true, message: 'Razorpay not configured on server. 14-day trial activated; connect Razorpay to collect subscription payments.' });
  }

  // Create Razorpay subscription (simplified). In production, use pre-created plan IDs.
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const resp = await fetch('https://api.razorpay.com/v1/subscriptions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({
      plan_id: process.env[`RAZORPAY_PLAN_${planId.toUpperCase()}`] || undefined,
      customer_notify: 1,
      total_count: 12,
      notes: { owner_key: ownerKey, plan_id: planId },
    }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    // Fallback: create a payment link for one month
    const linkResp = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
      body: JSON.stringify({ amount: PLAN_AMOUNTS[planId] || 69900, currency: 'INR', description: `PGPilot ${planId} plan`, notes: { owner_key: ownerKey, plan_id: planId, type: 'saas_subscription' } }),
    });
    const link = await linkResp.json();
    if (!linkResp.ok) return NextResponse.json({ error: link.error?.description || 'Razorpay error' }, { status: 500 });
    await db.from('subscriptions').upsert({ owner_key: ownerKey, plan_id: planId, status: 'past_due' }, { onConflict: 'owner_key' });
    return NextResponse.json({ ok: true, url: link.short_url });
  }
  await db.from('subscriptions').upsert({ owner_key: ownerKey, plan_id: planId, status: 'trialing', razorpay_subscription_id: data.id }, { onConflict: 'owner_key' });
  return NextResponse.json({ ok: true, subscriptionId: data.id, url: data.short_url || null, message: 'Subscription created. Complete payment in Razorpay.' });
}
