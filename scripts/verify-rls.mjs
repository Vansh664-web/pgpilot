import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

function loadEnv(path) {
  if (!fs.existsSync(path)) return {};
  const out = {};
  for (const line of fs.readFileSync(path,'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const env = { ...loadEnv('apps/web/.env.local'), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anon) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL/ANON_KEY in env');
  process.exit(1);
}

const supabase = createClient(url, anon, { auth: { persistSession: false } });

const protectedTables = ['organizations','organization_members','bookings','invoices','notifications','audit_logs','ai_conversations','admin_actions','financial_transactions'];
let failed = 0;

for (const table of protectedTables) {
  const { data, error } = await supabase.from(table).select('*').limit(5);
  if (error) {
    console.log(`[OK] ${table}: blocked or error (${error.code || 'err'})`);
    continue;
  }
  if ((data || []).length === 0) {
    console.log(`[OK] ${table}: anon sees 0 rows`);
  } else {
    console.log(`[FAIL] ${table}: anon can read ${data.length} rows`);
    failed++;
  }
}

// webhook_events should not be writable/readable by anon
const we = await supabase.from('webhook_events').select('*').limit(1);
if (we.error || (we.data||[]).length===0) console.log('[OK] webhook_events: not readable by anon');
else { console.log('[FAIL] webhook_events readable by anon'); failed++; }

console.log(failed ? `FAILED (${failed})` : 'PASS');
process.exit(failed ? 1 : 0);
