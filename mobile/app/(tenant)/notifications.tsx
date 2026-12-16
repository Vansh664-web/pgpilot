import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';

type Notification = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  read: boolean;
  created_at: string;
};

export default function TenantNotifications() {
  const { session } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session?.user?.id) return;
    const { data } = await supabase.from('notifications').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50);
    setItems((data || []) as Notification[]);
    setLoading(false);
  }, [session?.user?.id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>Your updates</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Notifications</Text>
        </View>

        {items.map(n => (
          <Pressable key={n.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', borderLeftWidth: n.read ? 0 : 4, borderLeftColor: '#4F6EF7' }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{n.title}</Text>
            {n.body && <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>{n.body}</Text>}
            <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 8 }}>{new Date(n.created_at).toLocaleString('en-IN')}</Text>
          </Pressable>
        ))}

        {items.length === 0 && (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, color: '#6B7280', marginTop: 16 }}>No notifications yet</Text>
            <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 4 }}>You'll see updates here</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
