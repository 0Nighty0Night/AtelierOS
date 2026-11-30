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
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const applyPendingGeminiKey = useCallback(async () => {
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (!pending) return;

    try {
      // `provider` MUSI być jawne — route /api/profile/gemini-key odrzuca
      // (400) żądania bez providera. Ścieżka `PENDING_KEY` zawsze dotyczy
      // klucza Gemini (tylko takie pole jest w formularzu rejestracji),
      // ale klucz musi być jawnie zadeklarowany, nie domyślany.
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

  const value = useMemo<SessionContextValue>(
    () => ({ user, loading, signOut }),
    [user, loading, signOut]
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
