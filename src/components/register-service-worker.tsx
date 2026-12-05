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
 * Rejestruje service worker `/sw.js` (scope: `/`), WYMUSZA ŚWIEŻY PARSE
 * manifestu PWA przez Chrome (patrz „manifest link bump” niżej) i loguje
 * pełną diagnostykę instalowalności do konsoli (DevTools → Console, `[pwa]`).
 *
 * ─── KLUCZOWY FIX: manifest link bump ──────────────────────────────────
 *
 * Chrome keyuje błędy parsowania manifestu po URL — jeśli pod danym URL
 * kiedykolwiek poleciał zepsuty response (np. w trakcie niedokończonego
 * deployu, gdy plik jeszcze nie istniał, a Next.js odpowiadał HTML-em 404),
 * Chrome zapamiętuje „ten manifest jest zepsuty” i NIE odświeża tej oceny
 * nawet po wyczyszczeniu site data. W efekcie widzisz w DevTools
 * `Manifest: Line: 1, column: 1, Syntax error.` mimo że `fetch()` w JS
 * pobiera bajt po bajcie poprawny JSON (hex `7b 22 6e 61 6d 65` = `{"name`).
 *
 * Rozwiązanie: przy każdym mountcie komponentu nadpisujemy `href`
 * elementu `<link rel="manifest">` na wersję z unikalnym query stringiem
 * (`?v=<build-id>-<timestamp>`). Zmiana atrybutu `href` powoduje, że
 * Chrome traktuje to jako NOWY manifest — pobiera go od zera i parsuje
 * bez zapamiętanego werdyktu. To jest jedyny znany sposób obejścia tego
 * cache bez resetowania profilu Chrome.
 *
 * ─── Warunki instalowalności (przypomnienie) ───────────────────────────
 *
 * Prompt „Zainstaluj” w Chrome pojawi się TYLKO, gdy jednocześnie:
 *   1. strona działa po HTTPS albo na `localhost`,
 *   2. manifest jest poprawnym JSON-em z ikoną PNG >= 192x192,
 *   3. zarejestrowany SW ma handler `fetch` i jest w stanie `activated`.
 *
 * W trybie dev rejestracja SW i bump manifestu są domyślnie WYŁĄCZONE
 * (cache psułby HMR). Włącz przez `NEXT_PUBLIC_PWA_DEV=1` w `.env.local`.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const log = (...args: unknown[]) => console.info('[pwa]', ...args);
    const warn = (...args: unknown[]) => console.warn('[pwa]', ...args);
    const error = (...args: unknown[]) => console.error('[pwa]', ...args);

    const isDev = process.env.NODE_ENV !== 'production';
    const devOverride = process.env.NEXT_PUBLIC_PWA_DEV === '1';
    const isPwaContextAllowed = !isDev || devOverride;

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

    // ---------- 2. MANIFEST LINK BUMP (główny fix) ----------

    // Znajdź WSZYSTKIE <link rel="manifest"> — Chrome używa PIERWSZEGO,
    // więc jeśli jest ich więcej, warto to wiedzieć (maskowałoby problem).
    const manifestLinks = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]')
    );
    log(
      `manifest linków w <head>: ${manifestLinks.length} →`,
      manifestLinks.map((el) => el.href)
    );
    if (manifestLinks.length === 0) {
      warn(
        'BRAK <link rel="manifest"> — Chrome nie znajdzie manifestu PWA. ' +
          'Sprawdź, czy `metadata.manifest` w `src/app/layout.tsx` jest ustawione.'
      );
    } else if (manifestLinks.length > 1) {
      warn(
        'WIĘCEJ NIŻ JEDEN <link rel="manifest"> — Chrome użyje PIERWSZEGO, ' +
          'a pozostałe są ignorowane. To może maskować prawdziwy problem.'
      );
    }

    // Bump PIERWSZEGO linku (bo Chrome używa pierwszego). Unikalny token:
    // build-id (z next.config.ts) + timestamp. Nieważne, że token zmienia
    // się przy każdym reloadzie — manifest jest tani (kilka KB), a każda
    // zmiana wymusza świeży parse po stronie Chrome.
    if (manifestLinks[0]) {
      const originalHref = manifestLinks[0].href;
      if (isPwaContextAllowed) {
        try {
          const url = new URL(originalHref, window.location.origin);
          const token = `${process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev'}-${Date.now()}`;
          url.searchParams.set('v', token);
          const newHref = url.toString();
          manifestLinks[0].href = newHref;
          log(
            'manifest link bump (wymusza świeży parse przez Chrome\'a):',
            originalHref,
            '→',
            newHref
          );
        } catch (e) {
          warn('nie udało się zbumpować href manifestu:', e);
        }
      } else {
        log(
          'dev-mode: bump manifestu POMINIĘTY. ' +
            'Do testów PWA użyj `bun run build && bun run start` ' +
            'albo ustaw NEXT_PUBLIC_PWA_DEV=1 i zrestartuj dev.'
        );
      }
    }

    // ---------- 3. Weryfikacja manifestu (po bumpie) ----------

    const manifestHref =
      document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href ??
      '/manifest-app.json';
    log('manifest URL (dla diagnostyki i fetch):', manifestHref);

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
              'Możliwe przyczyny: BOM, strona błędu proxy/CDN, albo zła kompresja.'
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

    // ---------- 4. Rejestracja SW ----------

    if (!isPwaContextAllowed) {
      // Ten komunikat poszedł już wyżej przy „manifest link bump”, tutaj
      // nie dublujemy — reszta logiki i tak nie ma sensu w dev.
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

    // ---------- 5. Install prompt ----------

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

    // Fallback: jeśli po 5s od mountu `beforeinstallprompt` nie wystrzelił,
    // to znaczy że Chrome uważa aplikację za NIE-instalowalną. Wtedy jedyne
    // miejsce, gdzie Chrome napisze prawdę, to Application → Manifest.
    const installTimer =
      isPwaContextAllowed
        ? window.setTimeout(() => {
            if (!window.__pwaInstallPrompt) {
              warn(
                'beforeinstallprompt NIE wystrzelił w ciągu 5s. Chrome uważa ' +
                  'tę aplikację za NIE-instalowalną. Otwórz DevTools → ' +
                  'Application → Manifest — tam Chrome WPROST pisze, co blokuje ' +
                  '(np. „manifest syntax error”, „icon download failure”, ' +
                  '„no matching service worker”). Bez tej informacji nie da ' +
                  'się zawęzić przyczyny.'
              );
            }
          }, 5000)
        : undefined;

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      if (installTimer !== undefined) {
        window.clearTimeout(installTimer);
      }
    };
  }, []);

  return null;
}
