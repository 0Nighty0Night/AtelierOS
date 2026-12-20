'use client';

import { useEffect, useState } from 'react';
import { Bell, Download, Share } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import type { InstallPromptEvent } from '@/components/register-service-worker';
import { enablePush, getPushState, pushSupported } from '@/lib/push-client';

const INSTALL_KEY = 'atelier-os:pwa-install-snooze';
const PUSH_KEY = 'atelier-os:push-prompt-snooze';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 3000;

function snoozed(key: string): boolean {
  try {
    const at = Number(localStorage.getItem(key));
    return !!at && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

function snooze(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {}
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  );
}

type Banner = 'install' | 'ios' | 'push' | null;

/**
 * Po zalogowaniu: (1) zachęta do zainstalowania aplikacji (PWA), (2) w zainstalowanej
 * aplikacji — prośba o włączenie powiadomień, bez szukania ich w Ustawieniach.
 * Pokazujemy jeden baner naraz; „Później” odkłada go na 14 dni.
 */
export function PwaPrompts() {
  const { t } = useI18n();
  const { user, loading } = useSession();
  const [banner, setBanner] = useState<Banner>(null);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // Zdarzenie instalacji (Chrome / Edge / Android); może przyjść przed zalogowaniem.
  useEffect(() => {
    if (window.__pwaInstallPrompt) setInstallEvent(window.__pwaInstallPrompt);
    const onBefore = (e: Event) => {
      e.preventDefault();
      window.__pwaInstallPrompt = e as InstallPromptEvent;
      setInstallEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      window.__pwaInstallPrompt = undefined;
      setInstallEvent(null);
      setBanner(null);
    };
    window.addEventListener('beforeinstallprompt', onBefore);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBefore);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Wybór banera dopiero po zalogowaniu i krótkiej zwłoce, żeby nie zasłaniać pierwszego widoku.
  useEffect(() => {
    if (loading || !user) {
      setBanner(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (isStandalone()) {
        if (!pushSupported() || snoozed(PUSH_KEY)) return;
        if (Notification.permission !== 'default') return;
        if ((await getPushState()) !== 'off') return;
        if (!cancelled) setBanner('push');
        return;
      }
      if (snoozed(INSTALL_KEY)) return;
      if (installEvent) setBanner('install');
      else if (isIos()) setBanner('ios');
    }, SHOW_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loading, user, installEvent]);

  if (!banner && !done) return null;

  async function install() {
    if (!installEvent) return;
    setBusy(true);
    try {
      await installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      if (outcome === 'dismissed') snooze(INSTALL_KEY);
      window.__pwaInstallPrompt = undefined;
      setInstallEvent(null);
      setBanner(null);
    } catch {
      setBanner(null);
    } finally {
      setBusy(false);
    }
  }

  async function turnOnPush() {
    setBusy(true);
    const state = await enablePush();
    setBusy(false);
    if (state === 'on') {
      setBanner(null);
      setDone(true);
      window.setTimeout(() => setDone(false), 3500);
    } else {
      snooze(PUSH_KEY);
      setBanner(null);
    }
  }

  function later() {
    snooze(banner === 'push' ? PUSH_KEY : INSTALL_KEY);
    setBanner(null);
  }

  const Icon = banner === 'push' ? Bell : banner === 'ios' ? Share : Download;

  return (
    <div
      role="status"
      style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}
      className="fixed left-4 right-4 z-40 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-line bg-surface p-4 ink-shadow sm:left-auto sm:right-4 sm:mx-0"
    >
      <Icon
        size={18}
        className="mt-0.5 shrink-0 text-primary"
        strokeWidth={1.75}
      />
      <div className="min-w-0 flex-1 space-y-2">
        {done ? (
          <p className="text-sm text-ink">{t('pwa.pushDone')}</p>
        ) : (
          <>
            <p className="font-serif text-lg leading-tight text-ink">
              {banner === 'push' ? t('pwa.pushTitle') : t('pwa.installTitle')}
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              {banner === 'push'
                ? t('pwa.pushBody')
                : banner === 'ios'
                  ? t('pwa.iosBody')
                  : t('pwa.installBody')}
            </p>
            <div className="flex gap-2">
              {banner !== 'ios' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={banner === 'push' ? turnOnPush : install}
                  className="rounded-full bg-primary px-4 py-1.5 text-sm text-canvas transition disabled:opacity-50"
                >
                  {banner === 'push' ? t('pwa.pushBtn') : t('pwa.installBtn')}
                </button>
              )}
              <button
                type="button"
                onClick={later}
                className="rounded-full border border-line px-4 py-1.5 text-sm text-ink-muted transition hover:text-ink"
              >
                {banner === 'ios' ? t('pwa.gotIt') : t('pwa.later')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
