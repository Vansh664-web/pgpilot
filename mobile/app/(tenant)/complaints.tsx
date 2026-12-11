import { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, Pressable, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';

export default function TenantComplaints() {
  const { profile } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  async function load() {
    if (!profile?.tenant_id) return;
    const { data } = await supabase.from('maintenance_tickets').select('*').eq('tenant_id', profile.tenant_id).order('created_at', { ascending: false });
    setItems(data || []);
  }
  useEffect(() => { load(); }, [profile?.tenant_id]);
  async function submit() {
    if (!title.trim() || !profile?.property_id) return;
    await supabase.from('maintenance_tickets').insert({ property_id: profile.property_id, tenant_id: profile.tenant_id, title: title.trim(), status: 'open' });
    setTitle(''); load();
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Complaints</Text>
      <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 }}>
        <TextInput value={title} onChangeText={setTitle} placeholder="Describe the issue" style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12 }} />
        <Pressable onPress={submit} style={{ backgroundColor: '#4F46E5', padding: 12, borderRadius: 12 }}><Text style={{ color: '#fff', fontWeight: '600', textAlign: 'center' }}>Submit</Text></Pressable>
      </View>
      {items.map((c) => (
        <View key={c.id} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={{ fontWeight: '600', color: '#0F172A' }}>{c.title}</Text>
          <Text style={{ color: '#64748B', marginTop: 4 }}>{c.status}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
