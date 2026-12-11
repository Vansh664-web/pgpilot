import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { Session } from '@supabase/supabase-js';
import type { Role } from './types';

type Profile = { id: string; role: Role; property_id: string | null; tenant_id: string | null; full_name: string | null; phone: string | null };
type AuthCtx = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (phoneOrEmail: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({ session: null, profile: null, loading: true, signIn: async () => ({}), signOut: async () => {}, refreshProfile: async () => {} });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(userId: string, fallbackPhone?: string | null) {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (data) { setProfile(data as Profile); return data as Profile; }
    // demo fallback: map by tenant account phone or default to owner
    const phone = fallbackPhone || '';
    const { data: ta } = await supabase.from('tenant_accounts').select('tenant_id,property_id,phone').eq('phone', phone).maybeSingle();
    if (ta) {
      const p: Profile = { id: userId, role: 'tenant', property_id: ta.property_id, tenant_id: ta.tenant_id, full_name: null, phone: ta.phone };
      setProfile(p); return p;
    }
    const owner: Profile = { id: userId, role: 'owner', property_id: '11111111-1111-1111-1111-111111111111', tenant_id: null, full_name: 'Owner', phone };
    setProfile(owner); return owner;
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      setSession(data.session);
      if (data.session?.user) loadProfile(data.session.user.id, data.session.user.phone ?? null).finally(() => setLoading(false));
      else setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event: string, sess: Session | null) => {
      setSession(sess);
      if (sess?.user) loadProfile(sess.user.id, sess.user.phone ?? null);
      else setProfile(null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signIn(phoneOrEmail: string, password: string) {
    const isEmail = phoneOrEmail.includes('@');
    const payload = isEmail ? { email: phoneOrEmail, password } : { phone: phoneOrEmail, password };
    const { error } = await supabase.auth.signInWithPassword(payload as any);
    if (error) {
      // demo mode fallback: allow local demo login without Supabase Auth user
      const demo = demoLogin(phoneOrEmail, password);
      if (demo) { setProfile(demo); return {}; }
      return { error: error.message };
    }
    return {};
  }

  function demoLogin(phoneOrEmail: string, password: string): Profile | null {
    // Demo credentials for local testing (no secrets)
    if (password !== 'demo1234' && password !== '1234') return null;
    if (phoneOrEmail.includes('owner') || phoneOrEmail === '+919999900001') {
      return { id: 'demo-owner', role: 'owner', property_id: '11111111-1111-1111-1111-111111111111', tenant_id: null, full_name: 'Vansh (Owner)', phone: phoneOrEmail };
    }
    if (phoneOrEmail.includes('warden') || phoneOrEmail === '+919999900002') {
      return { id: 'demo-warden', role: 'warden', property_id: '11111111-1111-1111-1111-111111111111', tenant_id: null, full_name: 'Ramesh (Warden)', phone: phoneOrEmail };
    }
    if (phoneOrEmail.includes('98765') || phoneOrEmail.includes('tenant')) {
      return { id: 'demo-tenant', role: 'tenant', property_id: '11111111-1111-1111-1111-111111111111', tenant_id: '10000001-0000-0000-0000-000000000001', full_name: 'Rahul Sharma', phone: '+91 98765 43210' };
    }
    return null;
  }

  async function signOut() {
    await supabase.auth.signOut().catch(() => {});
    setSession(null); setProfile(null);
  }

  async function refreshProfile() {
    if (session?.user) await loadProfile(session.user.id, session.user.phone);
  }

  return <Ctx.Provider value={{ session, profile, loading, signIn, signOut, refreshProfile }}>{children}</Ctx.Provider>;
}
