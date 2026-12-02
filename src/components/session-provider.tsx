'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

const PENDING_KEY = 'atelier-os:pending-gemini-key';

interface SessionContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isBanned: boolean;
  signOut: () => Promise<void>;
  refreshModeration: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBanned, setIsBanned] = useState(false);

  /**
   * Czyta flagi moderacji z profilu. Odporne na brak migracji 0014:
   * błąd "column is_admin does not exist" trafia do catch i flagi zostają
   * `false` — aplikacja działa dokładnie tak, jak przed moderacją.
   */
  const loadModerationFlags = useCallback(async (uid: string | null) => {
    if (!uid) {
      setIsAdmin(false);
      setIsBanned(false);
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('is_admin, is_banned')
        .eq('id', uid)
        .maybeSingle();
      if (error || !data) {
        setIsAdmin(false);
        setIsBanned(false);
        return;
      }
      setIsAdmin(data.is_admin === true);
      setIsBanned(data.is_banned === true);
    } catch {
      setIsAdmin(false);
      setIsBanned(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      setLoading(false);
      loadModerationFlags(data.user?.id ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      loadModerationFlags(session?.user?.id ?? null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadModerationFlags]);

  const applyPendingGeminiKey = useCallback(async () => {
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (!pending) return;

    try {
      const res = await fetch('/api/profile/gemini-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'gemini', apiKey: pending }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.error(
          '[session-provider] gemini-key save failed:',
          data?.error ?? res.status
        );
      }
    } catch (err) {
      console.error('[session-provider] gemini-key save error:', err);
    } finally {
      sessionStorage.removeItem(PENDING_KEY);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    applyPendingGeminiKey();
  }, [user?.id, applyPendingGeminiKey]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = '/login';
  }, []);

  const refreshModeration = useCallback(async () => {
    await loadModerationFlags(user?.id ?? null);
  }, [loadModerationFlags, user?.id]);

  const value = useMemo<SessionContextValue>(
    () => ({ user, loading, isAdmin, isBanned, signOut, refreshModeration }),
    [user, loading, isAdmin, isBanned, signOut, refreshModeration]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}

export { PENDING_KEY };
