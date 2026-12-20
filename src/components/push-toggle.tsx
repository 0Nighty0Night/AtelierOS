'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';
import {
  disablePush,
  enablePush,
  getPushState,
  pushSupported,
  type PushState,
} from '@/lib/push-client';

/** Zgoda na powiadomienia push w Ustawieniach (#39). Ukryte, dopóki serwer nie ma kluczy VAPID. */
export function PushToggle() {
  const { t } = useI18n();
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<PushState>('off');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!pushSupported()) return;
    setSupported(true);
    void getPushState().then(setState);
  }, []);

  if (!supported) return null;

  async function enable() {
    setBusy(true);
    setState(await enablePush());
    setBusy(false);
  }

  async function disable() {
    setBusy(true);
    try {
      await disablePush();
      setState('off');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-atelier space-y-2 border border-line bg-surface/70 p-4">
      <p className="eyebrow">{t('push.title')}</p>
      <p className="text-sm text-ink-muted">
        {state === 'denied' ? t('push.denied') : t('push.hint')}
      </p>
      {state !== 'denied' && (
        <button
          type="button"
          disabled={busy}
          onClick={state === 'on' ? disable : enable}
          className="rounded-full border border-line px-4 py-1.5 text-sm text-ink disabled:opacity-50"
        >
          {state === 'on' ? t('push.enabled') : t('push.enable')}
        </button>
      )}
    </div>
  );
}
