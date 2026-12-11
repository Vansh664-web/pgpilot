import { ScrollView, Text, View, Pressable } from 'react-native';
import { useAuth } from '../../lib/auth';
import { registerForPushNotificationsAsync } from '../../lib/notifications';
import { useState } from 'react';

export default function OwnerProfile() {
  const { session, profile, signOut } = useAuth();
  const [push, setPush] = useState<string | null>(null);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Profile</Text>
      <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 }}>
        <Text style={{ color: '#0F172A', fontWeight: '600' }}>{profile?.full_name || 'Owner'}</Text>
        <Text style={{ color: '#475569' }}>{session?.user?.email}</Text>
        <Text style={{ color: '#64748B' }}>Role: {profile?.role || 'owner'}</Text>
      </View>
      <Pressable onPress={async () => { const t = await registerForPushNotificationsAsync(); setPush(t || 'Permission not granted'); }} style={{ backgroundColor: '#fff', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
        <Text style={{ color: '#0F172A', fontWeight: '600' }}>Enable push notifications</Text>
        {push ? <Text style={{ color: '#64748B', marginTop: 6, fontSize: 12 }}>{push}</Text> : null}
      </Pressable>
      <Pressable onPress={signOut} style={{ backgroundColor: '#FEE2E2', padding: 14, borderRadius: 12 }}>
        <Text style={{ color: '#B91C1C', fontWeight: '600', textAlign: 'center' }}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}
