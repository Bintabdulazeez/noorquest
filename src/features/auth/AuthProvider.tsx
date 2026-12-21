import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Role = Database['public']['Enums']['app_role'];

type AuthState = {
  session: Session | null;
  loading: boolean;
  profile: Profile | null;
  roles: Role[];
  isAdmin: boolean;
  isStaff: boolean;
  isParent: boolean;
  recovery: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') { qc.clear(); setRecovery(false); }
      setSession(s);
      setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [qc]);

  const uid = session?.user.id;
  const me = useQuery({
    queryKey: ['me', uid],
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const [p, r] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid!).single(),
        supabase.from('user_roles').select('role').eq('user_id', uid!),
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      return { profile: p.data, roles: r.data.map((x) => x.role) };
    },
  });

  const value = useMemo<AuthState>(() => {
    const roles = me.data?.roles ?? [];
    return {
      session,
      loading: !ready || (!!uid && me.isPending),
      profile: me.data?.profile ?? null,
      roles,
      isAdmin: roles.includes('admin'),
      isStaff: roles.includes('admin') || roles.includes('reviewer'),
      isParent: me.data?.profile.account_type === 'parent',
      recovery,
      refresh: async () => { await qc.invalidateQueries({ queryKey: ['me'] }); },
      signOut: async () => { await supabase.auth.signOut(); },
    };
  }, [session, ready, uid, me.data, me.isPending, recovery, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Where a signed-in user should land. */
export function homePathFor(a: Pick<AuthState, 'isAdmin' | 'isStaff' | 'isParent'>) {
  if (a.isStaff) return '/admin';
  if (a.isParent) return '/parent';
  return '/app';
}
