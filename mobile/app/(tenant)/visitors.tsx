import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { shortDate } from '../../lib/format';

type VisitorLog = {
  id: string;
  property_id: string;
  visitor_id: string;
  entered_at: string;
  exited_at: string | null;
  purpose: string | null;
  visitor?: { id: string; name: string; phone: string | null };
};

export default function TenantVisitors() {
  const { profile } = useAuth();
  const [logs, setLogs] = useState<VisitorLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', purpose: 'Family visit' });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data } = await supabase
      .from('visitor_logs')
      .select('*, visitors!inner(id,name,phone)')
      .eq('property_id', profile.property_id)
      .eq('visitors.tenant_id', profile.tenant_id)
      .order('entered_at', { ascending: false });
    setLogs((data || []) as VisitorLog[]);
    setLoading(false);
  }, [profile?.property_id, profile?.tenant_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  async function addVisitor() {
    if (!form.name.trim() || !profile?.property_id) return;
    setMsg("Saving...");
    try {
      const { data: visitor, error } = await supabase.from('visitors').insert({ property_id: profile.property_id, name: form.name.trim(), phone: form.phone.trim() || null, tenant_id: profile.tenant_id }).select().single();
      if (error) throw error;
      await supabase.from('visitor_logs').insert({ property_id: profile.property_id, visitor_id: visitor.id, entered_at: new Date().toISOString(), purpose: form.purpose, exited_at: null });
      setForm({ name: '', phone: '', purpose: 'Family visit' });
      setMsg("Visitor entry logged. Security will approve at the gate.");
      setShowForm(false);
      await load();
    } catch (e: any) { setMsg(e.message || "Failed to log visitor"); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Gate register</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Visitors</Text>
          </View>
          <Pressable onPress={() => setShowForm(true)} style={{ height: 40, backgroundColor: '#4F6EF7', borderRadius: 10, paddingHorizontal:    16, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>+ Log visitor</Text>
          </Pressable>
        </View>

        {msg && <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', borderRadius: 12, padding: 12 }}><Text style={{ color: '#047857', fontSize: 13 }}>{msg}</Text></View>}

        <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' }}>
          {logs.map(v => {
            const visitor = v.visitor;
            return (
              <View key={v.id} style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{visitor?.name || 'Unknown'}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{visitor?.phone || '—'} · {v.purpose || '—'}</Text>
                  <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>In: {v.entered_at ? new Date(v.entered_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '—'}{v.exited_at ? ` · Out: ${new Date(v.exited_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}` : ' · Inside'}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <View style={{ paddingHorizontal:    8, paddingVertical: 3, borderRadius: 999, backgroundColor: v.exited_at === null ? '#ECFDF5' : '#F3F4F6' }}>
                    <Text style={{ fontSize: 10, fontWeight: '500', color: v.exited_at === null ? '#047857' : '#6B7280' }}>{v.exited_at === null ? 'Inside' : 'Exited'}</Text>
                  </View>
                </View>
              </View>
            );
          })}
          {logs.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No visitor entries yet.</Text></View>}
        </View>

        <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => setShowForm(false)}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center' }} onPress={() => setShowForm(false)}>
            <View style={{ width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 24 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 20 }}>Log a visitor</Text>
              <Text style={{ fontSize: 13, color: '#6B7280', marginBottom: 16 }}>Entries are approved by security at the gate.</Text>
              <View style={{ gap: 14 }}>
                <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Visitor name</Text><TextInput value={form.name} onChangeText={e => setForm({...form, name: e})} placeholder="Full name" style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#F9FAFB', fontSize: 15 }} /></View>
                <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Phone</Text><TextInput value={form.phone} onChangeText={e => setForm({...form, phone: e})} placeholder="+91" style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#F9FAFB', fontSize: 15 }} /></View>
                <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Purpose</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{['Family visit','Friend','Delivery','Medical visit','Other'].map(purpose => (<Pressable key={purpose} onPress={() => setForm({...form, purpose})} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: form.purpose===purpose ? '#4F6EF7' : '#D1D5DB', backgroundColor: form.purpose===purpose ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 12, color: form.purpose===purpose ? '#3730A3' : '#374151' }}>{purpose}</Text></Pressable>))}</View></View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                <Pressable onPress={() => { setForm({ name: '', phone: '', purpose: 'Family visit' }); setShowForm(false); }} style={{ flex: 1, height: 48, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#374151', fontWeight: '600', fontSize: 14 }}>Cancel</Text></Pressable>
                <Pressable onPress={addVisitor} disabled={!form.name.trim()} style={{ flex: 1, height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>Log visitor</Text></Pressable>
              </View>
            </View>
          </Pressable>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}
