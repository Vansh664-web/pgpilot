import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, TextInput, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { shortDate } from '../../lib/format';
import type { Ticket } from '../../lib/types';

export default function Support() {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id || '';
  const propertyId = profile?.property_id || '';
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Plumbing');
  const [photo, setPhoto] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [noticeDate, setNoticeDate] = useState('2026-12-31');
  const [noticeMsg, setNoticeMsg] = useState('');

  const load = useCallback(async () => {
    if (!tenantId) return;
    const { data } = await supabase.from('maintenance_tickets').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false });
    setTickets((data||[]) as any);
  }, [tenantId]);
  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  async function pickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo access.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].base64 ? `data:image/jpeg;base64,${res.assets[0].base64}` : res.assets[0].uri);
  }

  async function submitTicket() {
    if (!title.trim() || !tenantId) return;
    setSaving(true);
    try {
      // store photo in notes as data-url reference marker for demo; real app uploads to Supabase Storage
      const { error } = await supabase.from('maintenance_tickets').insert({
        property_id: propertyId, tenant_id: tenantId, title: title.trim(), category, priority: 'medium', status: 'open',
        notes: photo ? 'Photo attached from mobile app' : null,
      });
      if (error) throw error;
      setTitle(''); setPhoto(null);
      await load();
      Alert.alert('Submitted', 'Your complaint was sent to the owner.');
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setSaving(false); }
  }

  async function submitNotice() {
    if (!tenantId) return;
    const { error } = await supabase.from('tenant_notices').insert({
      property_id: propertyId, tenant_id: tenantId, preferred_move_out_date: noticeDate, message: noticeMsg || null, status: 'pending'
    });
    if (error) { Alert.alert('Error', error.message); return; }
    setNoticeMsg('');
    Alert.alert('Notice submitted', 'Owner has been notified.');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Help & notice</Text>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Raise a complaint</Text>
          <TextInput value={title} onChangeText={setTitle} placeholder="What's the issue?" style={input} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['Plumbing','Electrical','Wi-Fi','Housekeeping','Food','Other'].map(c => (
                <Pressable key={c} onPress={() => setCategory(c)} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: category===c ? '#4F6EF7' : '#F3F4F6' }}>
                  <Text style={{ fontSize: 12, color: category===c ? 'white' : '#374151' }}>{c}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <Pressable onPress={pickPhoto} style={{ height: 42, borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#374151', fontSize: 13 }}>{photo ? 'Photo selected (tap to change)' : 'Add photo (optional)'}</Text>
          </Pressable>
          {photo && <Image source={{ uri: photo }} style={{ width: '100%', height: 160, borderRadius: 12, marginTop: 10 }} />}
          <Pressable onPress={submitTicket} disabled={saving || !title.trim()} style={{ marginTop: 12, height: 44, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}>
            <Text style={{ color: 'white', fontWeight: '600' }}>{saving ? 'Submitting...' : 'Submit complaint'}</Text>
          </Pressable>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 10 }}>My tickets</Text>
          {tickets.length === 0 ? <Text style={{ color: '#6B7280', fontSize: 13 }}>No complaints yet.</Text> : tickets.map(t => (
            <View key={t.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: '500', color: '#111827', flex: 1 }}>{t.title}</Text>
                <Text style={{ fontSize: 12, color: t.status === 'resolved' ? '#047857' : t.status === 'in_progress' ? '#B45309' : '#B91C1C', textTransform: 'capitalize' }}>{t.status.replace('_',' ')}</Text>
              </View>
              <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{t.category || 'General'} · {shortDate(t.created_at)}</Text>
            </View>
          ))}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Submit move-out notice</Text>
          <TextInput value={noticeDate} onChangeText={setNoticeDate} placeholder="YYYY-MM-DD" style={input} />
          <TextInput value={noticeMsg} onChangeText={setNoticeMsg} placeholder="Message (optional)" style={[input, { marginTop: 8, height: 80 }]} multiline />
          <Pressable onPress={submitNotice} style={{ marginTop: 10, height: 44, backgroundColor: '#FEF2F2', borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FECACA' }}>
            <Text style={{ color: '#B91C1C', fontWeight: '600' }}>Submit move-out notice</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const input = { height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#FAFAFA' } as const;
