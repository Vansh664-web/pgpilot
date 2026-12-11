import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, TextInput, Pressable, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Room, Tenant, Bed, Enquiry } from '../../lib/types';

export default function Operations() {
  const { profile } = useAuth();
  const propertyId = profile?.property_id || '11111111-1111-1111-1111-111111111111';
  const [rooms, setRooms] = useState<Room[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [roomId, setRoomId] = useState('');
  const [prev, setPrev] = useState('');
  const [curr, setCurr] = useState('');
  const [rate, setRate] = useState('8');
  const [refreshing, setRefreshing] = useState(false);
  const [mealCounts, setMealCounts] = useState({ breakfast: 0, lunch: 0, dinner: 0 });
  const [saving, setSaving] = useState(false);
  const today = '2026-12-11';
  const month = '2026-12-01';

  const load = useCallback(async () => {
    const [r, b, t, e, m] = await Promise.all([
      supabase.from('rooms').select('*').eq('property_id', propertyId).order('name'),
      supabase.from('beds').select('*').eq('property_id', propertyId),
      supabase.from('tenants').select('*').eq('property_id', propertyId).in('status', ['active','on_notice']),
      supabase.from('enquiries').select('*').eq('property_id', propertyId).order('created_at', { ascending: false }).limit(10),
      supabase.from('meal_preferences').select('*').eq('property_id', propertyId).eq('date', today),
    ]);
    const roomList = (r.data || []) as Room[];
    setRooms(roomList); setBeds((b.data||[]) as any); setTenants((t.data||[]) as any); setEnquiries((e.data||[]) as any);
    if (!roomId && roomList[0]) setRoomId(roomList[0].id);
    const prefs = (m.data || []) as any[];
    const active = (t.data || []) as Tenant[];
    let breakfast=0,lunch=0,dinner=0;
    for (const ten of active) { const p = prefs.find(x=>x.tenant_id===ten.id); if (p ? p.breakfast : true) breakfast++; if (p? p.lunch:true) lunch++; if (p? p.dinner:true) dinner++; }
    setMealCounts({ breakfast, lunch, dinner });
  }, [propertyId, roomId]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const units = Math.max(Number(curr || 0) - Number(prev || 0), 0);
  const total = units * Number(rate || 0);
  const roomTenants = tenants.filter(t => beds.some(b => b.id === t.bed_id && b.room_id === roomId));
  const perTenant = roomTenants.length ? Math.round(total / roomTenants.length) : 0;

  async function saveMeter() {
    if (!roomId) return;
    setSaving(true);
    try {
      const { data: reading, error: rErr } = await supabase.from('meter_readings').insert({
        property_id: propertyId, room_id: roomId, month, previous_reading: Number(prev||0), current_reading: Number(curr||0), rate_per_unit: Number(rate||0)
      }).select().single();
      if (rErr) throw rErr;
      for (const t of roomTenants) {
        const { data: existing } = await supabase.from('payments').select('*').eq('tenant_id', t.id).eq('month', month).maybeSingle();
        const base = Number(existing?.amount_due ?? t.monthly_rent) - Number(existing?.electricity_amount ?? 0);
        await supabase.from('payments').upsert({
          tenant_id: t.id, property_id: propertyId, month,
          amount_due: base + perTenant,
          amount_paid: Number(existing?.amount_paid ?? 0),
          status: Number(existing?.amount_paid ?? 0) >= (base + perTenant) ? 'paid' : Number(existing?.amount_paid ?? 0) > 0 ? 'partial' : 'pending',
          electricity_amount: perTenant,
          meter_reading_id: reading.id,
          mode: existing?.mode ?? null,
        }, { onConflict: 'tenant_id,month' });
      }
      Alert.alert('Saved', `Electricity ${inr(perTenant)} added per tenant (${roomTenants.length} tenants).`);
      setPrev(curr); setCurr('');
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setSaving(false); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Operations</Text>
          <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>Quick actions for daily PG work.</Text>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }}>Meter reading</Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, marginBottom: 12 }}>Enter current reading and split equally.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {rooms.map(r => (
                <Pressable key={r.id} onPress={() => setRoomId(r.id)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: roomId === r.id ? '#4F6EF7' : '#F3F4F6' }}>
                  <Text style={{ color: roomId === r.id ? 'white' : '#374151', fontSize: 12, fontWeight: '500' }}>{r.name}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field label="Previous" value={prev} onChange={setPrev} />
            <Field label="Current" value={curr} onChange={setCurr} />
            <Field label="₹/unit" value={rate} onChange={setRate} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <MiniStat label="Units" value={String(units)} />
            <MiniStat label="Total" value={inr(total)} />
            <MiniStat label="Per tenant" value={inr(perTenant)} />
          </View>
          <Pressable onPress={saveMeter} disabled={saving || !roomId} style={{ marginTop: 14, height: 44, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}>
            <Text style={{ color: 'white', fontWeight: '600' }}>{saving ? 'Saving...' : `Add to rent (${roomTenants.length} tenants)`}</Text>
          </Pressable>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Today's mess headcount</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <MiniStat label="Breakfast" value={String(mealCounts.breakfast)} />
            <MiniStat label="Lunch" value={String(mealCounts.lunch)} />
            <MiniStat label="Dinner" value={String(mealCounts.dinner)} />
          </View>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Recent leads</Text>
          {enquiries.length === 0 ? <Text style={{ color: '#6B7280', fontSize: 13 }}>No enquiries yet.</Text> : enquiries.map(e => (
            <View key={e.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '500', color: '#111827' }}>{e.name}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280' }}>{e.phone}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={() => Linking.openURL(`tel:${e.phone}`)} style={{ paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#F3F4F6', borderRadius: 8 }}><Text style={{ fontSize: 12 }}>Call</Text></Pressable>
                <Pressable onPress={() => Linking.openURL(`https://wa.me/${e.phone.replace(/[^\d]/g,'')}`)} style={{ paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#ECFDF5', borderRadius: 8 }}><Text style={{ fontSize: 12, color: '#047857' }}>WhatsApp</Text></Pressable>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 11, color: '#6B7280', marginBottom: 4 }}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} keyboardType="numeric" style={{ height: 42, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 10, backgroundColor: '#FAFAFA' }} />
    </View>
  );
}
function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 10 }}>
      <Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text>
      <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 }}>{value}</Text>
    </View>
  );
}
