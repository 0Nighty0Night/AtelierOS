'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';
import { OFFLINE_SYNCED_EVENT, flushQueue, readQueue } from '@/lib/offline-queue';

/** Cienka „zakładka” nad dolnym navem: stan offline, liczba oczekujących, synchronizacja. */
export function OfflineBanner() {
  const { t } = useI18n();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    const refresh = () => setPending(readQueue(localStorage).length);
    const sync = async () => {
      if (readQueue(localStorage).length === 0) return;
      const { data } = await createClient().auth.getUser();
      if (!data.user) return;
      const uid = data.user.id;
      const n = await flushQueue(localStorage, async (payload) => {
        const { error } = await createClient().from('practice_sessions').insert({ ...payload, user_id: uid });
        if (error) throw error;
      });
      refresh();
      if (n > 0) {
        setSynced(true);
        window.dispatchEvent(new Event(OFFLINE_SYNCED_EVENT));
        window.setTimeout(() => setSynced(false), 4000);
      }
    };
    const onOnline = () => {
      setOnline(true);
      sync();
    };
    const onOffline = () => setOnline(false);
    setOnline(navigator.onLine);
    refresh();
    if (navigator.onLine) sync();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  if (online && !synced) return null;
  return (
    <div
      role="status"
      className="ink-shadow fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-line bg-surface px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted"
    >
      {synced ? t('offline.synced') : pending > 0 ? t('offline.pending', { n: pending }) : t('offline.banner')}
    </div>
  );
}
