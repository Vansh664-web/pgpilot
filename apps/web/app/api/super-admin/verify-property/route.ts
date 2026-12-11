import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export async function POST(req: Request) {
  const secret = req.headers.get('x-super-admin-secret');
  if (!process.env.SUPER_ADMIN_SECRET || secret !== process.env.SUPER_ADMIN_SECRET) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { propertyId, is_verified } = await req.json();
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { error } = await db.from('properties').update({ is_verified }).eq('id', propertyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
