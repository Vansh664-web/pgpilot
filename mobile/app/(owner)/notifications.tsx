import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';

export default function OwnerNotifications() {
  const { session } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { (async () => {
    if (!session?.user?.id) return;
    const { data } = await supabase.from('notifications').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50);
    setItems(data || []);
  })(); }, [session?.user?.id]);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Notifications</Text>
      {items.map((n) => (
        <View key={n.id} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={{ fontWeight: '600', color: '#0F172A' }}>{n.title}</Text>
          {n.body ? <Text style={{ color: '#475569', marginTop: 4 }}>{n.body}</Text> : null}
        </View>
      ))}
      {items.length === 0 && <Text style={{ color: '#64748B' }}>No notifications yet.</Text>}
    </ScrollView>
  );
}
