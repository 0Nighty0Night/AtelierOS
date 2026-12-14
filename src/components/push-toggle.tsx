'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function keyToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/** Zgoda na powiadomienia push w Ustawieniach (#39). Ukryte, dopóki serwer nie ma kluczy VAPID. */
export function PushToggle() {
  const { t } = useI18n();
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<'off' | 'on' | 'denied'>('off');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!PUBLIC_KEY || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    setSupported(true);
    if (Notification.permission === 'denied') {
      setState('denied');
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub ? 'on' : 'off'))
      .catch(() => {});
  }, []);

  if (!supported) return null;

  async function enable() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState('denied');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToBytes(PUBLIC_KEY!),
      });
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      setState(res.ok ? 'on' : 'off');
    } catch {
      setState('off');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState('off');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card-atelier space-y-2 border border-line bg-surface/70 p-4">
      <p className="eyebrow">{t('push.title')}</p>
      <p className="text-sm text-ink-muted">{state === 'denied' ? t('push.denied') : t('push.hint')}</p>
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
