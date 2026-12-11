import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (preferred) before running.');
  process.exit(1);
}
const db = createClient(url, key);

async function main() {
  const propertyId = '33333333-3333-3333-3333-333333333333';
  const now = new Date().toISOString();
  const month = new Date().toISOString().slice(0,7) + '-01';

  await db.from('properties').upsert({
    id: propertyId, name: 'Royal Heritage PG - Agra', city: 'Agra',
    address: 'Tajganj, Agra, UP 282001', owner_name: 'Demo Owner', owner_upi_id: 'demoowner@oksbi',
    slug: 'royal-heritage-pg-agra', public_description: 'Demo PG listing for product walkthrough.',
    amenities: ['Wi-Fi','Home food','CCTV','Power backup','Laundry'], contact_phone: '+91 99999 00001'
  });

  const floors = [
    { id: 'f3000001-0000-0000-0000-000000000001', property_id: propertyId, name: 'Ground Floor', sort_order: 1 },
    { id: 'f3000002-0000-0000-0000-000000000002', property_id: propertyId, name: 'First Floor', sort_order: 2 },
    { id: 'f3000003-0000-0000-0000-000000000003', property_id: propertyId, name: 'Second Floor', sort_order: 3 },
  ];
  await db.from('floors').upsert(floors);

  const rooms: any[] = [];
  const beds: any[] = [];
  const tenants: any[] = [];
  const payments: any[] = [];
  let bedN = 1;
  for (let f = 0; f < 3; f++) {
    for (let r = 1; r <= 4; r++) {
      const roomId = `r300000${f+1}-0000-0000-0000-00000000000${r}`;
      const sharing = r <= 2 ? 2 : 3;
      const rent = sharing === 2 ? 8000 : 6500;
      rooms.push({ id: roomId, property_id: propertyId, floor_id: floors[f].id, name: `${f+1}0${r}`, sharing_type: sharing === 2 ? 'Double' : 'Triple', monthly_rent: rent });
      for (let b = 0; b < sharing; b++) {
        const bedId = `b300000${f+1}-000${r}-0000-0000-00000000000${b+1}`;
        const occupied = bedN <= 18; // 18 occupied, rest vacant
        beds.push({ id: bedId, property_id: propertyId, room_id: roomId, label: String.fromCharCode(65+b), status: occupied ? 'occupied' : 'vacant' });
        if (occupied) {
          const tenantId = `t3000000-0000-0000-0000-${String(bedN).padStart(12,'0')}`;
          tenants.push({ id: tenantId, property_id: propertyId, bed_id: bedId, full_name: `Demo Tenant ${bedN}`, phone: `+91 90000 ${String(10000+bedN)}`, status: 'active', monthly_rent: rent, security_deposit: rent, rent_due_day: 5, kyc_status: bedN % 3 === 0 ? 'verified' : 'pending' });
          payments.push({ tenant_id: tenantId, property_id: propertyId, month, amount_due: rent, amount_paid: bedN % 4 === 0 ? 0 : rent, status: bedN % 4 === 0 ? 'pending' : 'paid', mode: bedN % 4 === 0 ? null : 'upi' });
        }
        bedN++;
      }
    }
  }
  await db.from('rooms').upsert(rooms);
  await db.from('beds').upsert(beds);
  await db.from('tenants').upsert(tenants);
  await db.from('payments').upsert(payments, { onConflict: 'tenant_id,month' });

  await db.from('maintenance_tickets').upsert([
    { id: 'mt300000-0000-0000-0000-000000000001', property_id: propertyId, title: 'Geyser not heating (Room 101)', category: 'Electrical', status: 'open', priority: 'high', created_at: now },
    { id: 'mt300000-0000-0000-0000-000000000002', property_id: propertyId, title: 'Wi-Fi slow on 2nd floor', category: 'Wi-Fi', status: 'in_progress', priority: 'medium', created_at: now },
  ]);

  console.log('Demo seeded: Royal Heritage PG - Agra (3 floors, 12 rooms, 30 beds, 18 tenants).');
}

main().catch((e) => { console.error(e); process.exit(1); });
