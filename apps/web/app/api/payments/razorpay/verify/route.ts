import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// Verifies signature ONLY. Payment status is finalized by webhook.
export async function POST(req: Request) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json().catch(() => ({}));
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return NextResponse.json({ error: 'Missing payment verification fields' }, { status: 400 });
  }
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
  const expected = crypto.createHmac('sha256', secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const valid = expected === razorpay_signature;
  if (!valid) return NextResponse.json({ ok: false, verified: false, error: 'Invalid signature' }, { status: 400 });

  // Record verification event (idempotent). Do NOT mark business payment paid here.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && service) {
    const db = createClient(url, service);
    await db.from('webhook_events').upsert({
      provider: 'razorpay',
      event_id: `verify_${razorpay_payment_id}`,
      event_type: 'payment.signature_verified',
      payload: { razorpay_order_id, razorpay_payment_id },
      status: 'received',
    }, { onConflict: 'provider,event_id' });
  }
  return NextResponse.json({ ok: true, verified: true, status: 'signature_verified_await_webhook' });
}
