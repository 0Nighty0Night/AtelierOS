'use client';

import { useEffect } from 'react';

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

declare global {
  interface Window {
    __pwaInstallPrompt?: InstallPromptEvent;
  }
}

/**
 * Rejestruje service worker `/sw.js` (scope: `/`), wymusza jego świeży fetch
 * (bez HTTP cache) i loguje pełną diagnostykę instalowalności PWA do konsoli
 * (DevTools → Console, prefiks `[pwa]`).
 *
 * Manifest leży POD `/manifest.json` — świadomie Z DALA od historycznego
 * `/manifest.webmanifest`, który Chrome cache'ował pusty z poprzednich
 * deployów i odrzucał parserem („Syntax error at line 1, column 1”).
 *
 * Prompt „Zainstaluj” w Chrome pojawi się TYLKO, gdy jednocześnie:
 *   1. strona działa po HTTPS albo na `localhost`,
 *   2. `/manifest.json` zwraca poprawny JSON z `application/manifest+json`,
 *      z `name`, `start_url`, `display: standalone` i ikoną ≥ 144×144,
 *   3. zarejestrowany SW ma handler `fetch` i jest w stanie `activated`.
 *
 * W trybie dev rejestracja jest domyślnie WYŁĄCZONA (cache psuł HMR).
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const log = (...args: unknown[]) => console.info('[pwa]', ...args);
    const warn = (...args: unknown[]) => console.warn('[pwa]', ...args);
    const error = (...args: unknown[]) => console.error('[pwa]', ...args);

    // ---------- 1. Sanity checks ----------

    if (!('serviceWorker' in navigator)) {
      error('ta przeglądarka nie wspiera service workerów — instalacja PWA niemożliwa');
      return;
    }

    if (!window.isSecureContext) {
      warn(
        'brak secure context (strona NIE działa po HTTPS ani na localhost). ' +
          'Service worker się NIE zarejestruje, prompt instalacji się NIE pojawi. ' +
          'Otwórz aplikację pod https://… albo http://localhost:3000.'
      );
    }

    if (window.matchMedia('(display-mode: standalone)').matches) {
      log('aplikacja działa już w trybie standalone (jest zainstalowana)');
    }

    // ---------- 2. Weryfikacja manifestu ----------

    void (async () => {
      try {
        const res = await fetch('/manifest.json', { cache: 'no-store' });
        const ct = res.headers.get('content-type');
        log('manifest:', res.status, res.statusText, '· Content-Type:', ct);

        if (!res.ok) {
          warn('manifest zwrócił błąd HTTP — Chrome odrzuci instalację');
          return;
        }
        if (!ct || !/manifest\+json|application\/json/i.test(ct)) {
          warn(
            `manifest ma podejrzany Content-Type („${ct}”). ` +
              'Chrome oczekuje `application/manifest+json` lub `application/json`.'
          );
        }
        try {
          const data = await res.json();
          log('manifest JSON sparsowany — nazwa:', data?.name, '· display:', data?.display);
        } catch {
          warn('manifest NIE jest poprawnym JSON-em — Chrome go odrzuci');
        }
      } catch (e) {
        error('nie udało się pobrać manifestu:', e);
      }
    })();

    // ---------- 3. Rejestracja SW ----------

    const isDev = process.env.NODE_ENV !== 'production';
    const devOverride = process.env.NEXT_PUBLIC_PWA_DEV === '1';
    const shouldRegister = !isDev || devOverride;

    if (!shouldRegister) {
      log(
        'dev-mode: rejestracja SW POMINIĘTA. ' +
          'Do testów PWA użyj `bun run build && bun run start` ' +
          'albo ustaw NEXT_PUBLIC_PWA_DEV=1 i zrestartuj dev.'
      );
    } else {
      const register = async () => {
        try {
          // Wylistuj istniejące rejestracje — na produkcji może siedzieć
          // stary, popsuty SW z poprzednich deployów, który blokuje
          // aktualizację. Logujemy je, żeby użytkownik mógł je rozpoznać
          // w DevTools (Application → Service Workers → Unregister).
          const existing = await navigator.serviceWorker.getRegistrations();
          if (existing.length > 0) {
            log(
              `istniejące rejestracje SW (${existing.length}):`,
              existing.map((r) => ({
                scope: r.scope,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                scriptURL:
                  (r as any).active?.scriptURL ??
                  (r as any).installing?.scriptURL ??
                  (r as any).waiting?.scriptURL,
              }))
            );
          }

          const reg = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
            updateViaCache: 'none',
          });
          log('SW zarejestrowany · scope:', reg.scope);

          // Wymuś sprawdzenie aktualizacji (ignorujemy cache HTTP).
          await reg.update().catch(() => undefined);

          const reportState = () => {
            log('SW state:', {
              installing: !!reg.installing,
              waiting: !!reg.waiting,
              active: !!reg.active,
              controller: !!navigator.serviceWorker.controller,
            });
          };
          reportState();

          reg.onupdatefound = () => {
            log('znaleziono aktualizację SW — pobieram nową wersję');
            reportState();
          };
        } catch (e) {
          error('rejestracja SW nie powiodła się:', e);
        }
      };

      if (document.readyState === 'complete') {
        void register();
      } else {
        window.addEventListener('load', () => void register(), { once: true });
      }

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        log('controllerchange: nowy SW przejął kontrolę nad stroną');
      });
    }

    // ---------- 4. Install prompt ----------

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      window.__pwaInstallPrompt = event as InstallPromptEvent;
      log(
        'beforeinstallprompt: aplikacja JEST instalowalna. ' +
          'Chrome pokaże ikonę instalacji w pasku adresu, a my — przycisk w UI.'
      );
    };

    const onInstalled = () => {
      window.__pwaInstallPrompt = undefined;
      log('appinstalled: aplikacja została zainstalowana');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  return null;
}
