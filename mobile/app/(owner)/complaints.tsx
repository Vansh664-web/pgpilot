import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { shortDate } from '../../lib/format';
import type { Ticket } from '../../lib/types';

const filters = ['open','in_progress','resolved','all'] as const;

export default function Complaints() {
  const { profile } = useAuth();
  const propertyId = profile?.property_id || '11111111-1111-1111-1111-111111111111';
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number]>('open');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    let q = supabase.from('maintenance_tickets').select('*').eq('property_id', propertyId).order('created_at', { ascending: false });
    const { data } = await q;
    setTickets((data || []) as any);
  }, [propertyId]);
  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  async function setStatus(id: string, status: Ticket['status']) {
    await supabase.from('maintenance_tickets').update({ status, resolved_at: status === 'resolved' ? new Date().toISOString() : null }).eq('id', id);
    await load();
  }

  const shown = tickets.filter(t => filter === 'all' ? true : t.status === filter);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Complaints</Text>
        <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 4, marginBottom: 12 }}>Track and resolve tenant issues.</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          {filters.map(f => (
            <Pressable key={f} onPress={() => setFilter(f)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: filter===f ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: filter===f ? '#4F6EF7' : '#E5E7EB' }}>
              <Text style={{ fontSize: 12, color: filter===f ? 'white' : '#374151', textTransform: 'capitalize' }}>{f.replace('_',' ')}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 10 }}>
          {shown.map(t => (
            <View key={t.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', color: '#111827' }}>{t.title}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{t.category || 'General'} · {shortDate(t.created_at)}</Text>
                </View>
                <StatusPill status={t.status} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                {t.status !== 'in_progress' && t.status !== 'resolved' && <SmallBtn label="Mark in progress" onPress={() => setStatus(t.id,'in_progress')} />}
                {t.status !== 'resolved' && <SmallBtn label="Resolve" onPress={() => setStatus(t.id,'resolved')} tone="green" />}
              </View>
            </View>
          ))}
          {shown.length === 0 && <Text style={{ color: '#6B7280', paddingVertical: 20, textAlign: 'center' }}>No complaints in this filter.</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: any = { open: ['#FEF2F2','#B91C1C'], in_progress: ['#FFFBEB','#B45309'], resolved: ['#ECFDF5','#047857'] };
  const [bg, fg] = map[status] || ['#F3F4F6','#374151'];
  return <View style={{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}><Text style={{ color: fg, fontSize: 11, fontWeight: '600', textTransform: 'capitalize' }}>{status.replace('_',' ')}</Text></View>;
}
function SmallBtn({ label, onPress, tone }: { label: string; onPress: () => void; tone?: 'green' }) {
  return <Pressable onPress={onPress} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: tone==='green' ? '#ECFDF5' : '#F3F4F6' }}><Text style={{ fontSize: 12, fontWeight: '500', color: tone==='green' ? '#047857' : '#374151' }}>{label}</Text></Pressable>;
}
