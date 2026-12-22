'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  MentorStatus,
  isActivatedToday,
  loadMentorStatus,
  saveActivationDate,
  saveMentorStatus,
} from '@/lib/status';
import { todayYmd } from '@/lib/streak';
import { useSession } from '@/components/session-provider';
import { createClient } from '@/lib/supabase/client';
import { useToday } from '@/lib/use-today';
import { purgeOldChat } from '@/lib/chat-retention';

interface StatusContextValue {
  status: MentorStatus;
  activated: boolean;
  hydrated: boolean;
  setStatus: (status: MentorStatus) => void;
  activateToday: () => void;
  endDay: () => void;
}

const StatusContext = createContext<StatusContextValue | null>(null);

export function StatusProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const day = useToday();
  const [status, setStatusState] = useState<MentorStatus>('offline');
  const [activated, setActivated] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedStatus = loadMentorStatus();
      const activatedNow = isActivatedToday();
      if (activatedNow) {
        setStatusState(storedStatus === 'offline' ? 'online' : storedStatus);
        setActivated(true);
      } else {
        setStatusState('offline');
        setActivated(false);
      }
    } catch {}
    setHydrated(true);
  }, [day]);

  useEffect(() => {
    if (user) void purgeOldChat(user.id);
  }, [user?.id, day]);

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    supabase
      .from('profiles')
      .select('mentor_status, activation_date')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const today = todayYmd();
        if (data.activation_date === today) {
          const s = (data.mentor_status as MentorStatus) ?? 'online';
          setStatusState(s === 'offline' ? 'online' : s);
          setActivated(true);
          saveActivationDate(today);
          saveMentorStatus(s === 'offline' ? 'online' : s);
        } else {
          setStatusState('offline');
          setActivated(false);
          saveActivationDate(null);
          saveMentorStatus('offline');
        }
      });
  }, [user?.id, day]);

  const persist = useCallback(
    (patch: {
      mentor_status?: MentorStatus;
      activation_date?: string | null;
    }) => {
      if (!user) return;
      const supabase = createClient();
      supabase
        .from('profiles')
        .upsert({ id: user.id, ...patch }, { onConflict: 'id' })
        .select('id')
        .then(() => {});
    },
    [user?.id]
  );

  const setStatus = useCallback(
    (next: MentorStatus) => {
      setStatusState(next);
      saveMentorStatus(next);
      persist({ mentor_status: next });
    },
    [persist]
  );

  const activateToday = useCallback(() => {
    const today = todayYmd();
    saveActivationDate(today);
    setActivated(true);
    setStatusState('online');
    saveMentorStatus('online');
    persist({ mentor_status: 'online', activation_date: today });
  }, [persist]);

  const endDay = useCallback(() => {
    saveActivationDate(null);
    setActivated(false);
    setStatusState('offline');
    saveMentorStatus('offline');
    persist({ mentor_status: 'offline', activation_date: null });
  }, [persist]);

  const value = useMemo<StatusContextValue>(
    () => ({ status, activated, hydrated, setStatus, activateToday, endDay }),
    [status, activated, hydrated, setStatus, activateToday, endDay]
  );

  return (
    <StatusContext.Provider value={value}>{children}</StatusContext.Provider>
  );
}

export function useStatus(): StatusContextValue {
  const ctx = useContext(StatusContext);
  if (!ctx) throw new Error('useStatus must be used within StatusProvider');
  return ctx;
}
