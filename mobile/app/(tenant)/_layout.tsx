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
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="rent" options={{ title: 'Rent', tabBarIcon: ({ color, size }) => <Ionicons name="card-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="complaints" options={{ title: 'Complaints', tabBarIcon: ({ color, size }) => <Ionicons name="construct-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="documents" options={{ href: null, title: 'Documents' }} />
      <Tabs.Screen name="support" options={{ href: null, title: 'Help' }} />
      <Tabs.Screen name="receipts" options={{ href: null, title: 'Receipts' }} />
      <Tabs.Screen name="notifications" options={{ href: null, title: 'Notifications' }} />
      <Tabs.Screen name="payments" options={{ href: null, title: 'Payments' }} />
      <Tabs.Screen name="booking" options={{ href: null, title: 'Booking' }} />
      <Tabs.Screen name="property" options={{ href: null, title: 'Property' }} />
    </Tabs>
  );
}
