import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, shortDate } from '../../lib/format';

type BookingRequest = {
  id: string;
  property_id: string;
  name: string;
  phone: string;
  room: string;
  bed: string;
  move_in: string;
  months: number;
  status: 'pending' | 'approved' | 'declined';
  created_at: string;
  note?: string;
};

type Visit = {
  id: string;
  property_id: string;
  name: string;
  phone: string;
  visit_at: string;
  status: 'scheduled' | 'completed' | 'cancelled';
};

export default function BookingsScreen() {
  const { profile } = useAuth();
  const [requests, setRequests] = useState<BookingRequest[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [tab, setTab] = useState<'requests'|'visits'>('requests');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [visitForm, setVisitForm] = useState({ name: '', phone: '', slot: '2026-12-13T11:00' });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const [r, v] = await Promise.all([
      supabase.from('booking_requests').select('*').eq('property_id', profile.property_id).order('created_at', { ascending: false }),
      supabase.from('property_visits').select('*').eq('property_id', profile.property_id).order('visit_at', { ascending: false }),
    ]);
    setRequests((r.data || []) as BookingRequest[]);
    setVisits((v.data || []) as Visit[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const pending = requests.filter(r => r.status === 'pending').length;
  const upcoming = visits.filter(v => v.status === 'scheduled').length;

  async function decide(id: string, status: BookingRequest['status']) {
    const { error } = await supabase.from('booking_requests').update({ status }).eq('id', id);
    if (error) { Alert.alert('Error', error.message); return; }
    setRequests(prev => prev.map(x => x.id === id ? { ...x, status } : x));
    setMsg(status === 'approved' ? 'Booking approved.' : 'Request declined.');
  }

  async function scheduleVisit() {
    if (!visitForm.name.trim() || !visitForm.phone.trim() || !profile?.property_id) return;
    const { error } = await supabase.from('property_visits').insert({
      property_id: profile.property_id, name: visitForm.name.trim(), phone: visitForm.phone.trim(), visit_at: visitForm.slot, status: 'scheduled'
    });
    if (error) { Alert.alert('Error', error.message); return; }
    setMsg(`Visit scheduled for ${visitForm.name.trim()}.`);
    setVisitForm({ name: '', phone: '', slot: '2026-12-13T11:00' });
    await load();
  }

  async function setVisitStatus(id: string, status: Visit['status']) {
    const { error } = await supabase.from('property_visits').update({ status }).eq('id', id);
    if (error) { Alert.alert('Error', error.message); return; }
    setVisits(prev => prev.map(v => v.id === id ? { ...v, status } : v));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>December 2026</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Bookings & Visits</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Kpi label="Pending requests" value={String(pending)} />
          <Kpi label="Upcoming visits" value={String(upcoming)} />
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(['requests','visits'] as const).map(t => (
            <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: tab===t ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: tab===t ? '#4F6EF7' : '#E5E7EB', alignItems: 'center' }}>
              <Text style={{ color: tab===t ? 'white' : '#374151', fontSize: 13, fontWeight: '500' }}>{t==='requests'?'Booking requests':'Visit scheduling'}</Text>
            </Pressable>
          ))}
        </View>

        {msg && <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', borderRadius: 12, padding: 12 }}><Text style={{ color: '#047857', fontSize: 13 }}>{msg}</Text></View>}

        {tab === 'requests' && (
          <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' }}>
            {requests.map(r => (
              <Pressable key={r.id} style={{ flexDirection: 'row', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{r.name}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{r.phone}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Room {r.room} · Bed {r.bed} · {shortDate(r.move_in)}</Text>
                  {r.note && <Text style={{ fontSize: 12, color: '#4F6EF7', marginTop: 2 }}>{r.note}</Text>}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <View style={{ paddingHorizontal:    10, paddingVertical: 4, borderRadius: 999, backgroundColor: r.status==='pending'?'#FFFBEB':r.status==='approved'?'#ECFDF5':'#FEF2F2' }}>
                    <Text style={{ fontSize: 11, fontWeight: '500', color: r.status==='pending'?'#B45309':r.status==='approved'?'#047857':'#DC2626' }}>{r.status}</Text>
                  </View>
                  {r.status === 'pending' && (
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <Pressable onPress={() => decide(r.id, 'approved')} style={{ height: 32, paddingHorizontal:    12, backgroundColor: '#10B981', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>Approve</Text></Pressable>
                      <Pressable onPress={() => decide(r.id, 'declined')} style={{ height: 32, paddingHorizontal:    12, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#374151', fontSize: 11, fontWeight: '600' }}>Decline</Text></Pressable>
                    </View>
                  )}
                </View>
              </Pressable>
            ))}
            {requests.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No booking requests yet.</Text></View>}
          </View>
        )}

        {tab === 'visits' && (
          <>
            <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', gap: 1 }}>
              {visits.map(v => (
                <View key={v.id} style={{ flexDirection: 'row', padding: 14, justifyContent: 'space-between', backgroundColor: 'white' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{v.name}</Text>
                    <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{v.phone} · {shortDate(v.visit_at.slice(0,10))} at {v.visit_at.slice(11,16)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <View style={{ paddingHorizontal:    10, paddingVertical: 4, borderRadius: 999, backgroundColor: v.status==='scheduled'?'#FFFBEB':v.status==='completed'?'#ECFDF5':'#F3F4F6' }}>
                      <Text style={{ fontSize: 11, fontWeight: '500', color: v.status==='scheduled'?'#B45309':v.status==='completed'?'#047857':'#6B7280' }}>{v.status}</Text>
                    </View>
                    {v.status === 'scheduled' && (
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <Pressable onPress={() => setVisitStatus(v.id, 'completed')} style={{ height: 32, paddingHorizontal:    12, backgroundColor: '#10B981', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>Done</Text></Pressable>
                        <Pressable onPress={() => setVisitStatus(v.id, 'cancelled')} style={{ height: 32, paddingHorizontal:    12, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#374151', fontSize: 11, fontWeight: '600' }}>Cancel</Text></Pressable>
                      </View>
                    )}
                  </View>
                </View>
              ))}
              {visits.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No visits scheduled.</Text></View>}
            </View>

            <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', marginTop: 16, gap: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }}>Schedule a visit</Text>
              <View style={{ gap: 10 }}>
                <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Visitor name</Text><TextInput value={visitForm.name} onChangeText={e => setVisitForm({...visitForm, name: e})} placeholder="Full name" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal:    12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
                <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Phone</Text><TextInput value={visitForm.phone} onChangeText={e => setVisitForm({...visitForm, phone: e})} placeholder="+91" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal:    12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
                <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Preferred slot</Text><TextInput value={visitForm.slot} onChangeText={e => setVisitForm({...visitForm, slot: e})} style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal:    12, backgroundColor: '#F9FAFB', fontSize: 14 }} /></View>
              </View>
              <Pressable onPress={scheduleVisit} disabled={!visitForm.name.trim() || !visitForm.phone.trim()} style={{ height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: visitForm.name.trim() && visitForm.phone.trim() ? 1 : 0.5 }}><Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>Schedule visit</Text></Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 20, fontWeight: '700', color: '#111827', marginTop: 6 }}>{value}</Text></View>;
}
