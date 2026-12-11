import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { ownerKey, razorpayKeyId, razorpayKeySecret, razorpayWebhookSecret } = body;
  if (!ownerKey || !razorpayKeyId) return NextResponse.json({ error: 'ownerKey and razorpayKeyId required' }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!service) return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY not configured on server' }, { status: 500 });
  const db = createClient(url, service);
  const { error } = await db.from('owner_payment_settings').upsert({
    owner_key: ownerKey,
    razorpay_key_id: razorpayKeyId,
    razorpay_key_secret: razorpayKeySecret || null,
    razorpay_webhook_secret: razorpayWebhookSecret || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'owner_key' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
