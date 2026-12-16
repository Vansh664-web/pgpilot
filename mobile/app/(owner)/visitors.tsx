import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { shortDate } from '../../lib/format';

type Visitor = { id: string; property_id: string; name: string; phone: string | null; created_at: string; status?: string | null };
type VisitorLog = { id: string; property_id: string; visitor_id: string; entered_at: string; exited_at: string | null; purpose: string | null; visitor?: Visitor };
type Filter = 'all' | 'inside' | 'pending' | 'exited';

export default function VisitorsScreen() {
  const { profile } = useAuth();
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [logs, setLogs] = useState<VisitorLog[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [form, setForm] = useState({ name: '', phone: '', tenant: '', room: '', purpose: 'Family visit' });
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data: v } = await supabase.from('visitors').select('*').eq('property_id', profile.property_id).order('created_at', { ascending: false });
    const { data: l } = await supabase.from('visitor_logs').select('*').eq('property_id', profile.property_id).order('entered_at', { ascending: false });
    setVisitors((v || []) as Visitor[]);
    setLogs((l || []) as VisitorLog[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const inside = logs.filter(v => v.exited_at === null).length;
  const pending = visitors.filter(v => v.status === 'pending').length;
  const exited = logs.filter(v => v.exited_at !== null).length;

  const visible = filter === 'all' ? logs : logs.filter(v => {
    if (filter === 'inside') return v.exited_at === null;
    if (filter === 'exited') return v.exited_at !== null;
    return true;
  });

  async function addVisitor() {
    if (!form.name.trim() || !profile?.property_id) return;
    setMessage("Saving...");
    try {
      const { data: visitor, error } = await supabase.from('visitors').insert({ property_id: profile.property_id, name: form.name.trim(), phone: form.phone.trim() || null }).select().single();
      if (error) throw error;
      await supabase.from('visitor_logs').insert({ property_id: profile.property_id, visitor_id: visitor.id, entered_at: new Date().toISOString(), purpose: form.purpose, exited_at: null });
      setForm({ name: '', phone: '', tenant: '', room: '', purpose: 'Family visit' });
      setMessage(`Entry request logged for ${visitor.name}.`);
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to log visitor"); }
  }

  async function approve(visitorId: string) {
    if (!profile?.property_id) return;
    try {
      const now = new Date().toISOString();
      await supabase.from('visitor_logs').insert({ property_id: profile.property_id, visitor_id: visitorId, entered_at: now, purpose: "Approved entry", exited_at: null });
      setMessage("Visitor approved and marked inside.");
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to approve"); }
  }

  async function exit(logId: string) {
    try {
      await supabase.from('visitor_logs').update({ exited_at: new Date().toISOString() }).eq('id', logId);
      setMessage("Visitor checked out.");
      await load();
    } catch (e: any) { setMessage(e.message || "Failed to check out"); }
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: logs.length },
    { id: 'inside', label: 'Inside', count: inside },
    { id: 'pending', label: 'Awaiting approval', count: pending },
    { id: 'exited', label: 'Exited', count: exited },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>Gate register</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Visitors</Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Log every entry, approve visitors at the gate.</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Kpi label="Inside" value={String(inside)} tone="#10B981" />
          <Kpi label="Pending" value={String(pending)} tone="#F59E0B" />
          <Kpi label="Exited" value={String(exited)} tone="#6B7280" />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {filters.map(f => (
            <Pressable key={f.id} onPress={() => setFilter(f.id)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: filter===f.id ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: filter===f.id ? '#4F6EF7' : '#E5E7EB', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: filter===f.id ? 'white' : '#374151', fontSize: 11, fontWeight: '500' }}>{f.label}</Text>
              <Text style={{ color: filter===f.id ? 'white' : '#6B7280', fontSize: 11, fontWeight: '600', backgroundColor: filter===f.id ? 'rgba(255,255,255,0.2)' : '#F3F4F6', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 }}>{f.count}</Text>
            </Pressable>
          ))}
        </View>

        {message && <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', borderRadius: 12, padding: 12 }}><Text style={{ color: '#047857', fontSize: 13 }}>{message}</Text></View>}

        <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' }}>
          {visible.map(v => {
            const visitor = visitors.find(x => x.id === v.visitor_id);
            return (
              <View key={v.id} style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{visitor?.name || 'Unknown'}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{visitor?.phone || '—'} · {v.purpose || '—'}</Text>
                  <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>In: {v.entered_at ? new Date(v.entered_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '—'}{v.exited_at ? ` · Out: ${new Date(v.exited_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}` : ''}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <View style={{ paddingHorizontal:    8, paddingVertical: 3, borderRadius: 999, backgroundColor: v.exited_at === null ? '#ECFDF5' : '#F3F4F6' }}>
                    <Text style={{ fontSize: 10, fontWeight: '500', color: v.exited_at === null ? '#047857' : '#6B7280' }}>{v.exited_at === null ? 'Inside' : 'Exited'}</Text>
                  </View>
                  {v.exited_at === null && <Pressable onPress={() => exit(v.id)} style={{ height: 32, paddingHorizontal:    10, backgroundColor: '#EF4444', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>Mark exit</Text></Pressable>}
                </View>
              </View>
            );
          })}
          {visible.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No visitors in this view.</Text></View>}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', marginTop: 16, gap: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }}>Log a visitor</Text>
          <View style={{ gap: 10 }}>
            <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Visitor name</Text><TextInput value={form.name} onChangeText={e => setForm({...form, name: e})} placeholder="Full name" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
            <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Phone</Text><TextInput value={form.phone} onChangeText={e => setForm({...form, phone: e})} placeholder="+91" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Visiting tenant</Text><TextInput value={form.tenant} onChangeText={e => setForm({...form, tenant: e})} placeholder="Tenant name" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
              <View style={{ flex: 1 }}><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Room</Text><TextInput value={form.room} onChangeText={e => setForm({...form, room: e})} placeholder="101" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
            </View>
            <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Purpose</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{['Family visit','Friend','Delivery','Medical visit','Other'].map(p => (<Pressable key={p} onPress={() => setForm({...form, purpose: p})} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: form.purpose===p ? '#4F6EF7' : '#D1D5DB', backgroundColor: form.purpose===p ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 12, color: form.purpose===p ? '#3730A3' : '#374151' }}>{p}</Text></Pressable>))}</View></View>
          </View>
          <Pressable onPress={addVisitor} disabled={!form.name.trim()} style={{ height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: form.name.trim() ? 1 : 0.5 }}><Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>Log visitor</Text></Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 20, fontWeight: '700', color: tone, marginTop: 6 }}>{value}</Text></View>;
}
