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
 * Manifest sprawdzany pod `/manifest.webmanifest` — to DOKŁADNIE ta sama
 * ścieżka, na którą wskazuje `<link rel="manifest">` wstrzykiwany przez
 * Next.js z `src/app/manifest.ts`. Wcześniej diagnostyka odpytywała
 * `/manifest.json` (route handler), przez co raportowała „manifest OK”
 * mimo że przeglądarka parsowała INNY plik — pusty `/manifest.webmanifest`
 * z `public/`, który kończył się błędem i blokował instalację.
 *
 * Prompt „Zainstaluj” w Chrome pojawi się TYLKO, gdy jednocześnie:
 *   1. strona działa po HTTPS albo na `localhost`,
 *   2. `/manifest.webmanifest` zwraca poprawny JSON z ikoną ≥ 144×144,
 *      z `name`, `start_url`, `display: standalone`,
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
        const res = await fetch('/manifest.webmanifest', { cache: 'no-store' });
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
        const raw = await res.text();
        if (raw.trim().length === 0) {
          warn(
            'manifest jest PUSTY (0 bajtów). Chrome zgłosi „Syntax error at line 1, ' +
              'column 1” i zablokuje instalację. Sprawdź, czy plik ' +
              'public/manifest.webmanifest zawiera poprawny JSON.'
          );
          return;
        }
        try {
          const data = JSON.parse(raw);
          log('manifest JSON sparsowany — nazwa:', data?.name, '· display:', data?.display);
        } catch {
          warn(
            'manifest NIE jest poprawnym JSON-em — Chrome go odrzuci. ' +
              'Pierwsze 120 znaków:',
            raw.slice(0, 120)
          );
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
