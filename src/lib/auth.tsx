import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getProfile } from './api';
import { supabase } from './supabase';
import type { Profile } from './types';

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  /** True until we know both the session and (if signed in) whether a profile exists. */
  loading: boolean;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  session: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
});

type Loaded = { userId: string; profile: Profile | null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionKnown, setSessionKnown] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionKnown(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setSessionKnown(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Load the profile whenever the signed-in user changes
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getProfile(userId)
      .catch(() => null)
      .then((profile) => {
        if (!cancelled) setLoaded({ userId, profile });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    const profile = await getProfile(userId).catch(() => null);
    setLoaded({ userId, profile });
  }, [userId]);

  const current = userId && loaded?.userId === userId ? loaded : null;
  const loading = !sessionKnown || (userId !== null && current === null);

  return (
    <AuthContext.Provider value={{ session, profile: current?.profile ?? null, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
