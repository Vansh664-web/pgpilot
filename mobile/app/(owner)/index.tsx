import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, Modal, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, initials } from '../../lib/format';
import type { Property, Floor, Room, Bed, Tenant, Payment, Ticket } from '../../lib/types';

type Data = { floors: Floor[]; rooms: Room[]; beds: Bed[]; tenants: Tenant[]; payments: Payment[]; tickets: Ticket[] };

export default function OwnerHome() {
  const { profile, signOut } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyId] = useState(profile?.property_id || '');
  const [data, setData] = useState<Data>({ floors: [], rooms: [], beds: [], tenants: [], payments: [], tickets: [] });
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{ bed: Bed; room: Room; tenant: Tenant | null; payment: Payment | null } | null>(null);
  const month = '2026-12-01';

  const load = useCallback(async () => {
    const { data: props } = await supabase.from('properties').select('*').order('name');
    const list = (props || []) as Property[];
    setProperties(list);
    const pid = propertyId || profile?.property_id || list[0]?.id || '';
    if (!propertyId && pid) setPropertyId(pid);
    if (!pid) { setLoading(false); return; }
    const [f, r, b, t, p, tk] = await Promise.all([
      supabase.from('floors').select('*').eq('property_id', pid).order('sort_order'),
      supabase.from('rooms').select('*').eq('property_id', pid).order('name'),
      supabase.from('beds').select('*').eq('property_id', pid).order('label'),
      supabase.from('tenants').select('*').eq('property_id', pid),
      supabase.from('payments').select('*').eq('property_id', pid).eq('month', month),
      supabase.from('maintenance_tickets').select('*').eq('property_id', pid).neq('status', 'resolved'),
    ]);
    setData({ floors: (f.data||[]) as any, rooms: (r.data||[]) as any, beds: (b.data||[]) as any, tenants: (t.data||[]) as any, payments: (p.data||[]) as any, tickets: (tk.data||[]) as any });
    setLoading(false);
  }, [propertyId, profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const stats = useMemo(() => {
    const occupied = data.beds.filter(b => b.status === 'occupied').length;
    const pending = data.payments.filter(p => p.status !== 'paid').reduce((s, p) => s + Math.max(Number(p.amount_due) - Number(p.amount_paid), 0), 0);
    return { occupied, total: data.beds.length, pending, tickets: data.tickets.length };
  }, [data]);

  async function collectRent() {
    if (!selected?.tenant) return;
    const t = selected.tenant;
    const due = Number(selected.payment?.amount_due ?? t.monthly_rent);
    const { error } = await supabase.from('payments').upsert({
      tenant_id: t.id, property_id: t.property_id, month, amount_due: due, amount_paid: due, status: 'paid', mode: 'cash', paid_on: '2026-12-11'
    }, { onConflict: 'tenant_id,month' });
    if (error) { Alert.alert('Error', error.message); return; }
    setSelected(null);
    await load();
  }

  function waReminder() {
    if (!selected?.tenant) return;
    const t = selected.tenant;
    const due = Math.max(Number(selected.payment?.amount_due ?? t.monthly_rent) - Number(selected.payment?.amount_paid ?? 0), 0);
    const msg = encodeURIComponent(`Hi ${t.full_name}, reminder from PGPilot: rent due ${inr(due)} for Dec 2026. Please pay via UPI. Thank you.`);
    const phone = (t.phone || '').replace(/[^\d]/g, '');
    Linking.openURL(`https://wa.me/${phone}?text=${msg}`);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Signed in as {profile?.full_name || profile?.role}</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Overview</Text>
          </View>
          <Pressable onPress={signOut}><Text style={{ color: '#6B7280', fontSize: 13 }}>Sign out</Text></Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {properties.map(p => (
              <Pressable key={p.id} onPress={() => setPropertyId(p.id)} style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: p.id === propertyId ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: p.id === propertyId ? '#4F6EF7' : '#E5E7EB' }}>
                <Text style={{ color: p.id === propertyId ? 'white' : '#374151', fontSize: 13, fontWeight: '500' }}>{p.name.replace(' PG','')}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
          <Kpi label="Occupied beds" value={`${stats.occupied}/${stats.total}`} tone="#4F6EF7" />
          <Kpi label="Pending rent" value={inr(stats.pending)} tone="#F59E0B" />
          <Kpi label="Open tickets" value={String(stats.tickets)} tone="#EF4444" />
        </View>

        <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Bed matrix</Text>
        {loading ? <Text style={{ color: '#6B7280' }}>Loading...</Text> : data.floors.map(floor => {
          const rooms = data.rooms.filter(r => r.floor_id === floor.id);
          return (
            <View key={floor.id} style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: '#6B7280', marginBottom: 8, textTransform: 'uppercase' }}>{floor.name}</Text>
              <View style={{ gap: 10 }}>
                {rooms.map(room => {
                  const beds = data.beds.filter(b => b.room_id === room.id);
                  return (
                    <View key={room.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#E5E7EB' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                        <View>
                          <Text style={{ fontWeight: '600', color: '#111827' }}>{room.name}</Text>
                          <Text style={{ fontSize: 12, color: '#6B7280' }}>{room.sharing_type} · {inr(room.monthly_rent)}/bed</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {beds.map(bed => {
                          const tenant = data.tenants.find(t => t.bed_id === bed.id && t.status !== 'past') || null;
                          const payment = tenant ? data.payments.find(p => p.tenant_id === tenant.id) || null : null;
                          const color = bed.status === 'occupied' ? '#10B981' : bed.status === 'reserved' ? '#F59E0B' : '#D1D5DB';
                          const bg = bed.status === 'occupied' ? '#ECFDF5' : bed.status === 'reserved' ? '#FFFBEB' : '#F9FAFB';
                          return (
                            <Pressable key={bed.id} onPress={() => setSelected({ bed, room, tenant, payment })}
                              style={{ width: '31%', minWidth: 92, backgroundColor: bg, borderWidth: 1, borderColor: color, borderRadius: 12, padding: 10 }}>
                              <Text style={{ fontSize: 11, color: '#6B7280' }}>{bed.label}</Text>
                              <Text style={{ fontSize: 13, fontWeight: '600', color: '#111827', marginTop: 4 }} numberOfLines={1}>{tenant ? tenant.full_name.split(' ')[0] : 'Vacant'}</Text>
                              <Text style={{ fontSize: 10, color, marginTop: 4, textTransform: 'capitalize' }}>{bed.status}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' }} onPress={() => setSelected(null)}>
          <Pressable style={{ backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 }} onPress={(e) => e.stopPropagation()}>
            {selected && (
              <View>
                <View style={{ width: 40, height: 4, backgroundColor: '#D1D5DB', borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827' }}>{selected.room.name} · {selected.bed.label}</Text>
                <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>{selected.bed.status}</Text>
                {selected.tenant ? (
                  <View style={{ marginTop: 16, gap: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#4F6EF7', fontWeight: '700' }}>{initials(selected.tenant.full_name)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{selected.tenant.full_name}</Text>
                        <Text style={{ fontSize: 13, color: '#6B7280' }}>{selected.tenant.phone || 'No phone'}</Text>
                      </View>
                    </View>
                    <View style={{ backgroundColor: '#F9FAFB', borderRadius: 14, padding: 14 }}>
                      <Text style={{ fontSize: 12, color: '#6B7280' }}>Pending due (Dec)</Text>
                      <Text style={{ fontSize: 20, fontWeight: '700', color: '#111827', marginTop: 4 }}>
                        {inr(Math.max(Number(selected.payment?.amount_due ?? selected.tenant.monthly_rent) - Number(selected.payment?.amount_paid ?? 0), 0))}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <ActionBtn label="Call" onPress={() => selected.tenant?.phone && Linking.openURL(`tel:${selected.tenant.phone}`)} />
                      <ActionBtn label="WhatsApp" onPress={waReminder} />
                    </View>
                    <Pressable onPress={collectRent} style={{ height: 46, backgroundColor: '#10B981', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: 'white', fontWeight: '600' }}>Collect cash / Mark paid</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Text style={{ marginTop: 16, color: '#6B7280' }}>This bed is vacant. Assign a tenant from the web dashboard.</Text>
                )}
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}>
      <Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text>
      <Text style={{ fontSize: 20, fontWeight: '700', color: tone, marginTop: 6 }}>{value}</Text>
    </View>
  );
}
function ActionBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1, height: 42, borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', backgroundColor: 'white' }}>
      <Text style={{ color: '#374151', fontWeight: '500', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
