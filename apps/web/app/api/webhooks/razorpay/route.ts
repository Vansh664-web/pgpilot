import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { verifyRazorpaySignature } from '@/lib/payments/signature';

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 });

  if (!verifyRazorpaySignature(raw, signature, secret)) return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });

  const event = JSON.parse(raw);
  const eventId = event?.payload?.payment?.entity?.id || event?.payload?.subscription?.entity?.id || event?.id || randomUUID();
  const eventType = event?.event || 'unknown';

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const db = createClient(url, service);

  // Idempotency
  const { data: existing } = await db.from('webhook_events').select('id,processed_at').eq('provider', 'razorpay').eq('event_id', eventId).maybeSingle();
  if (existing?.processed_at) return NextResponse.json({ ok: true, duplicate: true });

  await db.from('webhook_events').upsert({ provider: 'razorpay', event_id: eventId, event_type: eventType, payload: event, processed_at: null, status: 'received' }, { onConflict: 'provider,event_id' });

  try {
    // SaaS subscription payments
    const notes = event?.payload?.payment?.entity?.notes || event?.payload?.subscription?.entity?.notes || {};
    if (notes?.type === 'saas_subscription' && notes?.owner_key && notes?.plan_id) {
      await db.from('subscriptions').upsert({
        owner_key: notes.owner_key,
        plan_id: notes.plan_id,
        status: 'active',
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30*86400000).toISOString(),
      }, { onConflict: 'owner_key' });
    }

    // Tenant rent payment link
    if (notes?.type === 'rent_payment' && notes?.tenant_id && notes?.month) {
      const amount = Number(event?.payload?.payment?.entity?.amount || 0) / 100;
      const tenantId = notes.tenant_id;
      const month = notes.month;
      const propertyId = notes.property_id;
      const { data: existingPay } = await db.from('payments').select('*').eq('tenant_id', tenantId).eq('month', month).maybeSingle();
      await db.from('payments').upsert({
        tenant_id: tenantId,
        property_id: propertyId,
        month,
        amount_due: Number(existingPay?.amount_due || amount),
        amount_paid: amount,
        status: 'paid',
        mode: 'upi',
        paid_on: new Date().toISOString().slice(0,10),
        transaction_id: event?.payload?.payment?.entity?.id || null,
      }, { onConflict: 'tenant_id,month' });
    }

    await db.from('webhook_events').update({ processed_at: new Date().toISOString(), status: 'processed' }).eq('provider', 'razorpay').eq('event_id', eventId);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    await db.from('webhook_events').update({ status: 'failed' }).eq('provider', 'razorpay').eq('event_id', eventId);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
