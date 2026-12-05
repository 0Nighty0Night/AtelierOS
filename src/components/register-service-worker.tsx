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
 * Rejestruje service worker `/sw.js` (scope: `/`) i zbiera diagnostykę
 * instalowalności PWA do konsoli (DevTools → Console, prefiks `[pwa]`).
 *
 * Prompt „Zainstaluj” w Chrome pojawia się TYLKO, gdy jednocześnie:
 *   1. strona działa po HTTPS albo na `localhost`,
 *   2. manifest ma `name`, `start_url`, `display: standalone`,
 *   3. manifest deklaruje ikonę ≥ 144×144 (SVG z `sizes: "any"` wystarczy),
 *   4. zarejestrowany service worker ma handler `fetch`.
 *
 * Gdy któryś warunek nie jest spełniony, przeglądarka NIE emituje
 * `beforeinstallprompt` i nie pokazuje promptu — dlatego każdy brak
 * logujemy jawnie, żeby dało się szybko zdiagnozować.
 *
 * W trybie dev rejestracja jest domyślnie WYŁĄCZONA (cache psułby HMR).
 * Chcesz testować PWA w dev? Ustaw `NEXT_PUBLIC_PWA_DEV=1` w `.env.local`
 * i zrestartuj serwer — albo po prostu zbuduj produkcję, co i tak jest
 * właściwym trybem testowania PWA.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!('serviceWorker' in navigator)) {
      console.warn(
        '[pwa] Ta przeglądarka nie wspiera service workerów. Instalacja PWA niemożliwa.'
      );
      return;
    }

    // Secure context jest wymagany — bez tego rejestracja rzuci SecurityError.
    if (!window.isSecureContext) {
      console.warn(
        '[pwa] Brak secure context (strona NIE działa po HTTPS ani na localhost). ' +
          'Service worker się NIE zarejestruje, prompt instalacji się NIE pojawi. ' +
          'Otwórz aplikację pod https://… albo http://localhost:3000 — nie po http://192.168.x.x.'
      );
    }

    const isDev = process.env.NODE_ENV !== 'production';
    const devOverride = process.env.NEXT_PUBLIC_PWA_DEV === '1';
    const shouldRegister = !isDev || devOverride;

    if (!shouldRegister) {
      console.info(
        '[pwa] dev-mode: rejestracja service workera POMINIĘTA. ' +
          'Prompt instalacji nie pojawi się w tej sesji. ' +
          'Aby go zobaczyć: zbuduj produkcję (bun run build && bun run start) ' +
          'albo ustaw NEXT_PUBLIC_PWA_DEV=1 i zrestartuj dev.'
      );
    } else {
      const register = async () => {
        try {
          const reg = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
          });
          console.info('[pwa] service worker zarejestrowany, scope =', reg.scope);
        } catch (error) {
          console.error(
            '[pwa] rejestracja service workera nie powiodła się:',
            error
          );
        }
      };

      if (document.readyState === 'complete') {
        void register();
      } else {
        window.addEventListener('load', () => void register(), { once: true });
      }
    }

    const onBeforeInstallPrompt = (event: Event) => {
      // `preventDefault` jest wymagane, żeby móc później wywołać `prompt()`
      // z własnego przycisku (patrz `src/components/pwa-install-button.tsx`).
      event.preventDefault();
      window.__pwaInstallPrompt = event as InstallPromptEvent;
      console.info(
        '[pwa] beforeinstallprompt: aplikacja JEST instalowalna — Chrome pokaże ' +
          'ikonę w pasku adresu oraz przycisk „Zainstaluj aplikację” w UI.'
      );
    };

    const onInstalled = () => {
      window.__pwaInstallPrompt = undefined;
      console.info('[pwa] appinstalled: aplikacja została zainstalowana.');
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
