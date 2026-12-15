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
import { isWorkspaceMode, type WorkspaceMode } from '@/lib/workspace';

const VIEW_KEY = 'atelier-admin-view';
const PENDING_KEY = 'atelier-os:pending-gemini-key';

interface SessionContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isBanned: boolean;
  /** `undefined` — jeszcze się wczytuje; `null` — nie wybrał atelier. */
  workspaceMode: WorkspaceMode | null | undefined;
  /** Admin: podgląd drugiego wariantu (tylko klient; konto nadal ma swój). */
  viewAs: WorkspaceMode | null;
  setViewAs: (mode: WorkspaceMode | null) => void;
  signOut: () => Promise<void>;
  refreshModeration: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBanned, setIsBanned] = useState(false);
  const [realMode, setWorkspaceMode] = useState<WorkspaceMode | null | undefined>(undefined);
  const [viewAs, setViewAsState] = useState<WorkspaceMode | null>(null);

  useEffect(() => {
    const v = localStorage.getItem(VIEW_KEY);
    if (isWorkspaceMode(v)) setViewAsState(v);
  }, []);

  const setViewAs = useCallback((mode: WorkspaceMode | null) => {
    setViewAsState(mode);
    if (mode) localStorage.setItem(VIEW_KEY, mode);
    else localStorage.removeItem(VIEW_KEY);
  }, []);

  // Admin może oglądać oba warianty; zwykłe konto zawsze dostaje swój.
  const workspaceMode = isAdmin && viewAs && realMode ? viewAs : realMode;

  /**
   * Czyta flagi moderacji z profilu. Odporne na brak migracji 0014:
   * błąd "column is_admin does not exist" trafia do catch i flagi zostają
   * `false` — aplikacja działa dokładnie tak, jak przed moderacją.
   */
  const loadModerationFlags = useCallback(async (uid: string | null) => {
    if (!uid) {
      setIsAdmin(false);
      setIsBanned(false);
      setWorkspaceMode(undefined);
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('is_admin, is_banned, workspace_mode')
        .eq('id', uid)
        .maybeSingle();
      if (error) {
        // Błąd odczytu (sieć, stara baza) — zachowujemy się jak przed
        // podziałem na warianty, zamiast wyrzucać na ekran wyboru.
        setIsAdmin(false);
        setIsBanned(false);
        setWorkspaceMode('mentor');
        return;
      }
      setIsAdmin(data?.is_admin === true);
      setIsBanned(data?.is_banned === true);
      // Brak wiersza = nowe konto, które jeszcze nie wybrało atelier.
      setWorkspaceMode(isWorkspaceMode(data?.workspace_mode) ? data.workspace_mode : null);
    } catch {
      setIsAdmin(false);
      setIsBanned(false);
      setWorkspaceMode('mentor');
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
    () => ({ user, loading, isAdmin, isBanned, workspaceMode, viewAs, setViewAs, signOut, refreshModeration }),
    [user, loading, isAdmin, isBanned, workspaceMode, viewAs, setViewAs, signOut, refreshModeration]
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
