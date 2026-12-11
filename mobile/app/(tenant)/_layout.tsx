import { Tabs, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth';

export default function TenantLayout() {
  const { profile } = useAuth();
  if (!profile) return <Redirect href="/(auth)/login" />;
  if (profile.role !== 'tenant') return <Redirect href="/(owner)" />;

  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: '#FFFFFF' },
      headerShadowVisible: false,
      headerTitleStyle: { fontWeight: '600', color: '#111827' },
      tabBarActiveTintColor: '#4F6EF7',
      tabBarInactiveTintColor: '#9CA3AF',
      tabBarStyle: { borderTopColor: '#E5E7EB', height: 84, paddingTop: 8 },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'My Stay', tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="documents" options={{ title: 'Documents', tabBarIcon: ({ color, size }) => <Ionicons name="document-text-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="support" options={{ title: 'Help', tabBarIcon: ({ color, size }) => <Ionicons name="help-circle-outline" size={size} color={color} /> }} />
    </Tabs>
  );
}
