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
 * Manifest sprawdzany pod href z `<link rel="manifest">`. Diagnostyka
 * pokazuje **wszystkie** `<link rel="manifest">` w dokumencie — bo Chrome
 * używa PIERWSZEGO z nich, a jeśli w HTML jest więcej niż jeden (np.
 * resztka po starych layoutach, albo duplikat wstrzyknięty przez coś
 * innego), łatwo testować nie ten, który parsuje przeglądarka.
 *
 * Prompt „Zainstaluj” w Chrome pojawi się TYLKO, gdy jednocześnie:
 *   1. strona działa po HTTPS albo na `localhost`,
 *   2. manifest jest poprawnym JSON-em z ikoną PNG >= 192x192,
 *   3. zarejestrowany SW ma handler `fetch` i jest w stanie `activated`.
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
          'Service worker się NIE zarejestruje, prompt instalacji się NIE pojawi.'
      );
    }

    if (window.matchMedia('(display-mode: standalone)').matches) {
      log('aplikacja działa już w trybie standalone (jest zainstalowana)');
    }

    // ---------- 2. Weryfikacja manifestu ----------

    // WSZYSTKIE <link rel="manifest"> — Chrome używa PIERWSZEGO, więc jeśli
    // jest ich kilka, warto wiedzieć. Wcześniejsze iteracje miały problem
    // z DUPLIKATEM linku (metadata.manifest + auto-inject z app/manifest.ts).
    const manifestLinks = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]')
    );
    log(
      `manifest linków w <head>: ${manifestLinks.length} →`,
      manifestLinks.map((el) => el.href)
    );
    if (manifestLinks.length === 0) {
      warn('BRAK <link rel="manifest"> — Chrome nie znajdzie manifestu PWA');
    } else if (manifestLinks.length > 1) {
      warn(
        'WIĘCEJ NIŻ JEDEN <link rel="manifest"> — Chrome użyje PIERWSZEGO, ' +
          'a pozostałe są ignorowane. To może maskować prawdziwy problem. ' +
          'Sprawdź, czy w kodzie nie ma dwóch źródeł manifestu.'
      );
    }

    const manifestHref = manifestLinks[0]?.href ?? '/manifest-app.json';
    log('manifest URL (pierwszy z <link>):', manifestHref);

    void (async () => {
      try {
        const res = await fetch(manifestHref, { cache: 'no-store' });
        const ct = res.headers.get('content-type');
        log('manifest:', res.status, res.statusText, '· Content-Type:', ct);

        if (!res.ok) {
          warn('manifest zwrócił błąd HTTP — Chrome odrzuci instalację');
          return;
        }

        // Bajty — jeśli nie zaczynają się od `7b` (`{`), to odpowiedź nie
        // jest JSON-em, tylko śmieciami (BOM, HTML, kompresja).
        const buf = new Uint8Array(await res.clone().arrayBuffer());
        const head = Array.from(buf.slice(0, 16))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join(' ');
        log('manifest pierwsze 16 bajtów (hex):', head);
        if (buf.length === 0) {
          warn('manifest jest PUSTY (0 bajtów) — Chrome odrzuci instalację');
          return;
        }
        if (buf[0] !== 0x7b) {
          warn(
            'manifest NIE zaczyna się od `{` (hex 7b) — to nie jest JSON. ' +
              'Możliwe przyczyny: BOM, strona błędu proxy/CDN, albo zła kompresja. ' +
              'Zgłoś pierwsze bajty powyżej.'
          );
        }

        try {
          const data = JSON.parse(await res.text());
          log(
            'manifest JSON sparsowany — nazwa:',
            data?.name,
            '· display:',
            data?.display,
            '· ikony:',
            Array.isArray(data?.icons) ? data.icons.length : 'brak'
          );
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
