/*
 * Service worker PWA.
 *
 * Podbij VERSION przy KAŻDEJ zmianie logiki cache albo listy precache —
 * bez tego użytkownicy z zainstalowaną apką zostaną na starej wersji.
 * Aktualnie: v6 — bump z v5 wymusza purge cache stron i zasobów po
 * poprzednich deployach (m.in. po przejściu manifestu na statyczny plik).
 *
 * Ten plik leży w `public/`, więc nie jest transpilowany — używaj tylko
 * składni wspieranej przez docelowe przeglądarki (bez TS, bez importów).
 */
const VERSION = 'v8';

const STATIC_CACHE = `atelier-static-${VERSION}`;
const PAGES_CACHE = `atelier-pages-${VERSION}`;
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [OFFLINE_URL, '/icons/atelier.svg'];

/* ------------------------------ INSTALL ------------------------------ */

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);

      // Dodajemy pojedynczo: `addAll` wywala CAŁY install, jeśli jeden plik
      // zwróci 404 — a wtedy SW się nie aktywuje i instalacja PWA przestaje
      // działać. Precache dotyczy wyłącznie plików, które NA PEWNO istnieją.
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            await cache.add(new Request(url, { cache: 'reload' }));
          } catch (error) {
            console.warn('[sw] nie udało się zapisać do cache:', url, error);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

/* ------------------------------ ACTIVATE ----------------------------- */

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== PAGES_CACHE)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* ------------------------------- MESSAGE ----------------------------- */

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* -------------------------------- FETCH ------------------------------ */

function isCacheableAsset(url) {
  if (url.pathname.startsWith('/_next/static/')) return true;
  if (url.pathname.startsWith('/icons/')) return true;
  return /\.(?:css|js|mjs|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|avif|ico)$/i.test(
    url.pathname
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Cache dotyczy tylko GET-ów.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Nie ruszamy innych originów (Supabase, Brevo itd.).
  if (url.origin !== self.location.origin) return;

  // API, auth, SW i manifesty PWA (pod każdą historyczną ścieżką) zawsze
  // na żywo — żadnego cache. Manifest MUSI zawsze trafiać do sieci —
  // jego `Cache-Control: no-store` (route handler) albo statyczny plik
  // z `public/` działają tylko wtedy, gdy SW sam go nie buforuje.
  //
  // Ikony PNG (`/icons/atelier-…`) też
  // puszczamy do sieci — ich cache obsługuje HTTP (nagłówek `immutable`).
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname === '/sw.js' ||
    url.pathname === '/manifest-app.json' ||
    url.pathname === '/manifest-data' ||
    url.pathname === '/manifest-pwa.json' ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname.startsWith('/icons/atelier-')
  ) {
    return;
  }

  // Nawigacje: network-first, fallback na cache, na końcu offline.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(PAGES_CACHE);
          cache.put(request, fresh.clone());
          return fresh;
        } catch {
          const cached = await caches.match(request);
          if (cached) return cached;

          const offline = await caches.match(OFFLINE_URL);
          if (offline) return offline;

          return new Response('Brak połączenia z internetem.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  // Zasoby statyczne: cache-first (mają hash w nazwie, są niezmienne).
  if (isCacheableAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;

        const fresh = await fetch(request);
        if (fresh.ok && fresh.type === 'basic') {
          cache.put(request, fresh.clone());
        }
        return fresh;
      })()
    );
  }
});


/* -------------------------------- PUSH ------------------------------- */
// #39: serwer wysyła puste powiadomienie (bez szyfrowanego ładunku), więc
// treść jest ogólna i zależy tylko od języka przeglądarki.

self.addEventListener('push', (event) => {
  const pl = ((self.navigator && self.navigator.language) || '').toLowerCase().startsWith('pl');
  event.waitUntil(
    self.registration.showNotification('Atelier OS', {
      body: pl ? 'Masz nowe powiadomienie.' : 'You have a new notification.',
      icon: '/icons/atelier.svg',
      tag: 'atelier-os',
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (all.length > 0) return all[0].focus();
      return self.clients.openWindow('/community');
    })()
  );
});
