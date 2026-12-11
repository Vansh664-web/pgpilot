import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { ownerKey, tenantId, propertyId, month, amount, tenantName, phone } = body;
  if (!ownerKey || !tenantId || !propertyId || !month || !amount) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!service) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
  const db = createClient(url, service);

  const { data: settings } = await db.from('owner_payment_settings').select('*').eq('owner_key', ownerKey).maybeSingle();
  const keyId = settings?.razorpay_key_id || process.env.RAZORPAY_KEY_ID;
  const keySecret = settings?.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return NextResponse.json({ error: 'Razorpay keys not connected. Add them in Settings > Payment gateway.' }, { status: 400 });

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const resp = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({
      amount: Math.round(Number(amount) * 100),
      currency: 'INR',
      description: `PG rent ${month}`,
      customer: { name: tenantName || 'Tenant', contact: (phone || '').replace(/\D/g,'').slice(-10) || undefined },
      notify: { sms: true, whatsapp: true },
      notes: { type: 'rent_payment', tenant_id: tenantId, property_id: propertyId, month, owner_key: ownerKey },
    }),
  });
  const data = await resp.json();
  if (!resp.ok) return NextResponse.json({ error: data?.error?.description || 'Razorpay error' }, { status: 500 });
  return NextResponse.json({ ok: true, url: data.short_url, id: data.id });
}
