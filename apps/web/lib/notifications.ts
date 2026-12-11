import { createClient } from '@supabase/supabase-js';

type NotificationInput = {
  userId?: string | null;
  organizationId?: string | null;
  title: string;
  body?: string;
  dedupeKey?: string;
};

function serviceDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function createNotification(input: NotificationInput) {
  const db = serviceDb();
  if (!db) return { ok: false, reason: 'no_db' as const };
  if (input.dedupeKey && input.userId) {
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data } = await db.from('notifications').select('id').eq('user_id', input.userId).eq('title', input.title).gte('created_at', since).limit(1);
    if (data && data.length) return { ok: true, deduped: true as const };
  }
  const { error } = await db.from('notifications').insert({
    user_id: input.userId || null,
    organization_id: input.organizationId || null,
    title: input.title,
    body: input.body || null,
  });
  if (error) return { ok: false, reason: error.message };
  return { ok: true, deduped: false as const };
}
