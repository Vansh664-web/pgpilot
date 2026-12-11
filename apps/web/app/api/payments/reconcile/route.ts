import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
  const db = createClient(url, service);
  const [events, payments] = await Promise.all([
    db.from('webhook_events').select('id,provider,event_id,event_type,status,received_at,processed_at').order('received_at', { ascending: false }).limit(50),
    db.from('payments').select('id,tenant_id,property_id,month,amount_due,amount_paid,status,mode,transaction_id,updated_at').order('updated_at', { ascending: false }).limit(50),
  ]);
  return NextResponse.json({ ok: true, events: events.data || [], payments: payments.data || [] });
}
