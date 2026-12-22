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
import type { AccountState } from '@/lib/declaration';
import { isWorkspaceMode, type WorkspaceMode } from '@/lib/workspace';

const VIEW_KEY = 'atelier-admin-view';

interface SessionContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isBanned: boolean;
  /** `undefined` — jeszcze się wczytuje; `null` — nie wybrał atelier. */
  workspaceMode: WorkspaceMode | null | undefined;
  /** Age and terms, unread moderation decisions. `undefined` = loading, `null` = could not be read (the server still guards). */
  account: AccountState | null | undefined;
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
  const [account, setAccount] = useState<AccountState | null | undefined>(undefined);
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
      setAccount(undefined);
      return;
    }
    void fetch('/api/account/declaration', { cache: 'no-store' })
      .then(async (res) => setAccount(res.ok ? ((await res.json()) as AccountState) : null))
      .catch(() => setAccount(null));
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

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = '/login';
  }, []);

  const refreshModeration = useCallback(async () => {
    await loadModerationFlags(user?.id ?? null);
  }, [loadModerationFlags, user?.id]);

  const value = useMemo<SessionContextValue>(
    () => ({ user, loading, isAdmin, isBanned, workspaceMode, account, viewAs, setViewAs, signOut, refreshModeration }),
    [user, loading, isAdmin, isBanned, workspaceMode, account, viewAs, setViewAs, signOut, refreshModeration]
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
