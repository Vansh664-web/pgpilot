import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { shortDate } from '../../lib/format';

type Ticket = {
  id: string;
  property_id: string;
  room_id: string | null;
  title: string;
  status: 'open' | 'in_progress' | 'resolved';
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  category?: string | null;
  assigned_to?: string | null;
  notes?: string | null;
  resolved_at?: string | null;
};

type Room = { id: string; name: string };

export default function ComplaintsScreen() {
  const { profile } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [filter, setFilter] = useState<'all'|'open'|'in_progress'|'resolved'>('all');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'Plumbing', room_id: '', priority: 'medium' as 'low'|'medium'|'high', assigned_to: '', notes: '' });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data: t } = await supabase.from('maintenance_tickets').select('*').eq('property_id', profile.property_id).order('created_at', { ascending: false });
    const { data: r } = await supabase.from('rooms').select('id,name').eq('property_id', profile.property_id);
    setTickets((t || []) as Ticket[]);
    setRooms((r || []) as Room[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = tickets.filter(t => filter === 'all' || t.status === filter);
  const counts = { open: tickets.filter(t=>t.status==='open').length, in_progress: tickets.filter(t=>t.status==='in_progress').length, resolved: tickets.filter(t=>t.status==='resolved').length };

  async function addTicket() {
    if (!form.title.trim() || !profile?.property_id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('maintenance_tickets').insert({
        property_id: profile.property_id, title: form.title.trim(), category: form.category,
        room_id: form.room_id || null, priority: form.priority, status: 'open',
        assigned_to: form.assigned_to || null, notes: form.notes || null,
      });
      if (error) throw error;
      setForm({ title: '', category: 'Plumbing', room_id: '', priority: 'medium', assigned_to: '', notes: '' });
      setShowForm(false);
      await load();
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setSaving(false); }
  }

  async function setStatus(t: Ticket, status: Ticket['status']) {
    const { error } = await supabase.from('maintenance_tickets').update({ status, resolved_at: status === 'resolved' ? new Date().toISOString() : null }).eq('id', t.id);
    if (error) { Alert.alert('Error', error.message); return; }
    setTickets(prev => prev.map(x => x.id === t.id ? { ...x, status } : x));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Complaints & Maintenance</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Complaints</Text>
          </View>
          <Pressable onPress={() => setShowForm(!showForm)} style={{ height: 40, backgroundColor: '#4F6EF7', borderRadius: 10, paddingHorizontal:      16, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>{showForm ? 'Close' : 'Log complaint'}</Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Kpi label="Open" value={String(counts.open)} tone="#EF4444" />
          <Kpi label="In progress" value={String(counts.in_progress)} tone="#F59E0B" />
          <Kpi label="Resolved" value={String(counts.resolved)} tone="#10B981" />
        </View>

        {showForm && (
          <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', gap: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }}>Log a complaint</Text>
            <View style={{ gap: 10 }}>
              <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Issue</Text><TextInput value={form.title} onChangeText={e => setForm({...form, title: e})} placeholder="e.g. Geyser not heating in Room 102" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
              <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Category</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{['Plumbing','Electrical','Wi-Fi','Housekeeping','Food','Other'].map(c => (<Pressable key={c} onPress={() => setForm({...form, category: c})} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: form.category===c ? '#4F6EF7' : '#D1D5DB', backgroundColor: form.category===c ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 12, color: form.category===c ? '#3730A3' : '#374151' }}>{c}</Text></Pressable>))}</View></View>
              <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Room</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Pressable onPress={() => setForm({...form, room_id: ''})} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: form.room_id==='' ? '#4F6EF7' : '#D1D5DB', backgroundColor: form.room_id==='' ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 12, color: form.room_id==='' ? '#3730A3' : '#374151' }}>None</Text></Pressable>{rooms.map(r => (<Pressable key={r.id} onPress={() => setForm({...form, room_id: r.id})} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: form.room_id===r.id ? '#4F6EF7' : '#D1D5DB', backgroundColor: form.room_id===r.id ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 12, color: form.room_id===r.id ? '#3730A3' : '#374151' }}>{r.name}</Text></Pressable>))}</View></View>
              <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Priority</Text><View style={{ flexDirection: 'row', gap: 6 }}>{(['low','medium','high'] as const).map(p => (<Pressable key={p} onPress={() => setForm({...form, priority: p})} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: form.priority===p ? '#4F6EF7' : '#D1D5DB', backgroundColor: form.priority===p ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 12, color: form.priority===p ? '#3730A3' : '#374151', textTransform: 'capitalize' }}>{p}</Text></Pressable>))}</View></View>
              <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Assign to</Text><TextInput value={form.assigned_to} onChangeText={e => setForm({...form, assigned_to: e})} placeholder="Ramesh (Plumber)" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
              <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Notes</Text><TextInput value={form.notes} onChangeText={e => setForm({...form, notes: e})} placeholder="Additional details" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
            </View>
            <Pressable onPress={addTicket} disabled={saving || !form.title.trim()} style={{ height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: saving || !form.title.trim() ? 0.5 : 1 }}><Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>{saving?'Saving...':'Save complaint'}</Text></Pressable>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(['all','open','in_progress','resolved'] as const).map(s => (
            <Pressable key={s} onPress={() => setFilter(s)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: filter===s ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: filter===s ? '#4F6EF7' : '#E5E7EB', alignItems: 'center' }}>
              <Text style={{ color: filter===s ? 'white' : '#374151', fontSize: 12, fontWeight: '500', textTransform: 'capitalize' }}>{s==='in_progress'?'In progress':s}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {filtered.map(t => {
            const room = rooms.find(r => r.id === t.room_id);
            return (
              <View key={t.id} style={{ flex: 1, minWidth: 160, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>{t.title}</Text>
                  <View style={{ paddingHorizontal:      8, paddingVertical: 2, borderRadius: 999, backgroundColor: t.priority==='high'?'#FEF2F2':t.priority==='medium'?'#FFFBEB':'#ECFDF5' }}>
                    <Text style={{ fontSize: 10, fontWeight: '500', color: t.priority==='high'?'#DC2626':t.priority==='medium'?'#B45309':'#047857' }}>{t.priority}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>{room?.name || 'General'} · {t.category || 'Other'}</Text>
                <View style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
                  <Pressable onPress={() => setStatus(t, 'open')} style={{ flex: 1, height: 32, backgroundColor: t.status==='open'?'#4F6EF7':'white', borderWidth: 1, borderColor: t.status==='open'?'#4F6EF7':'#D1D5DB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.status==='open'?'white':'#374151', fontSize: 11, fontWeight: '500' }}>Open</Text></Pressable>
                  <Pressable onPress={() => setStatus(t, 'in_progress')} style={{ flex: 1, height: 32, backgroundColor: t.status==='in_progress'?'#4F6EF7':'white', borderWidth: 1, borderColor: t.status==='in_progress'?'#4F6EF7':'#D1D5DB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.status==='in_progress'?'white':'#374151', fontSize: 11, fontWeight: '500' }}>In progress</Text></Pressable>
                  <Pressable onPress={() => setStatus(t, 'resolved')} style={{ flex: 1, height: 32, backgroundColor: t.status==='resolved'?'#10B981':'white', borderWidth: 1, borderColor: t.status==='resolved'?'#10B981':'#D1D5DB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.status==='resolved'?'white':'#374151', fontSize: 11, fontWeight: '500' }}>Resolve</Text></Pressable>
                </View>
              </View>
            );
          })}
          {filtered.length === 0 && <View style={{ width: '100%', padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No complaints in this view.</Text></View>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 20, fontWeight: '700', color: tone, marginTop: 6 }}>{value}</Text></View>;
}
