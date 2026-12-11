import '../global.css';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../lib/auth';
import { registerForPushNotificationsAsync } from '../lib/notifications';

function RootNav() {
  const { profile, loading, session } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === '(auth)';
    if (!profile && !inAuth) {
      router.replace('/(auth)/login');
    } else if (profile) {
      if (inAuth) {
        router.replace(profile.role === 'tenant' ? '/(tenant)' : '/(owner)');
      }
    }
  }, [profile, loading, segments]);

  useEffect(() => {
    const uid = profile?.id || session?.user?.id;
    if (uid) registerForPushNotificationsAsync(uid).catch(() => {});
  }, [profile?.id, session?.user?.id]);

  if (loading) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' }}><ActivityIndicator color="#4F6EF7" /></View>;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(owner)" />
        <Stack.Screen name="(tenant)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNav />
    </AuthProvider>
  );
}
