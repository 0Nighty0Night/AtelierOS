'use client';

import { useEffect } from 'react';

const SW_URL = '/sw.js';

/**
 * Rejestruje service workera odpowiedzialnego za instalację PWA i ekran offline.
 *
 * Świadomie NIE rejestrujemy SW w trybie dev:
 *  • `next dev` serwuje chunki z hashami, które zmieniają się przy każdej
 *    edycji — cache SW serwowałby nieaktualne moduły i HMR by „dziwniał”,
 *  • łatwiej pomylić błąd aplikacji z artefaktem cache przy debugowaniu.
 * W dev dodatkowo czyścimy rejestracje z poprzednich prób.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) void registration.unregister();
        })
        .catch(() => {
          // brak uprawnień / tryb prywatny — nie blokujemy aplikacji
        });
      return;
    }

    let disposed = false;
    // Czy strona była pod kontrolą SW *przed* tą rejestracją? Przy pierwszej
    // instalacji `clients.claim()` wywołuje `controllerchange` — bez tego
    // warunku strona przeładowałaby się zaraz po pierwszym wejściu.
    const hadController = Boolean(navigator.serviceWorker.controller);

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register(SW_URL, {
          scope: '/',
        });
        if (disposed) return;

        // Nowa wersja SW czeka w kolejce — każemy jej przejąć kontrolę,
        // a `controllerchange` odświeży stronę (patrz niżej).
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      } catch (error) {
        console.warn('[pwa] rejestracja service workera nie powiodła się', error);
      }
    };

    const onLoad = () => {
      void register();
    };

    // Po `load`, żeby rejestracja nie konkurowała o pasmo z pierwszym renderem.
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });

    let reloaded = false;
    const onControllerChange = () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      disposed = true;
      window.removeEventListener('load', onLoad);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return null;
}
