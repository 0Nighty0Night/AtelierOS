'use client';

import { useEffect } from 'react';

/**
 * Rejestruje service worker `/sw.js` (scope: `/`).
 *
 * Renderuje `null` — wstawiony raz w `src/app/layout.tsx`.
 *
 * W trybie dev rejestracja jest domyślnie WYŁĄCZONA, żeby cache nie
 * przykrywał HMR. Chcesz testować PWA lokalnie? Ustaw w `.env.local`:
 *   NEXT_PUBLIC_PWA_DEV=1
 * i zrestartuj `bun run dev` (zmienne NEXT_PUBLIC_* są inline-owane przy starcie).
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    const isDev = process.env.NODE_ENV !== 'production';
    const devOverride = process.env.NEXT_PUBLIC_PWA_DEV === '1';
    if (isDev && !devOverride) return;

    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
        console.error('[pwa] rejestracja service workera nie powiodła się:', error);
      });
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }, []);

  return null;
}
