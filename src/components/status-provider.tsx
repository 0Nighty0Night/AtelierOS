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
        saveMentorStatus('offline');
      }
    } catch {}
    setHydrated(true);
  }, []);

  const setStatus = useCallback((next: MentorStatus) => {
    setStatusState(next);
    saveMentorStatus(next);
  }, []);

  const activateToday = useCallback(() => {
    saveActivationDate(todayYmd());
    setActivated(true);
    setStatusState('online');
    saveMentorStatus('online');
  }, []);

  const endDay = useCallback(() => {
    saveActivationDate(null);
    setActivated(false);
    setStatusState('offline');
    saveMentorStatus('offline');
  }, []);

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
