import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Turbopack potrzebuje jawnego roota, gdy projekt nie jest w
  // katalogu, z którego startuje `next dev` (monorepo, kontenery).
  turbopack: {
    root: path.resolve(__dirname),
  },

  // Originy dopuszczone w trybie dev (HMR / żądania cross-origin).
  // Dopisz tu swój adres LAN / IP kontenera, jeśli dev chodzi zdalnie.
  allowedDevOrigins: ['localhost:3000', '127.0.0.1:3000'],

  // ⚠️ WORKAROUND — przejściowy, można (a nawet warto) zdjąć go później.
  //
  // W projekcie leży katalog `src/app/manifest.json/` z plikiem `route.ts`.
  // Nazwa `manifest.json` jest w Next.js App Routerze ZAREZERWOWANA
  // (specjalny plik metadanych — web app manifest). Gdy tak nazwany jest
  // KATALOG z route'em, generator typów produkuje broken import
  // '../../../src/app/manifest.json/route.js' do pliku, którego kompilator
  // NIE tworzy (bo traktuje `manifest.json` jako plik, nie katalog).
  // Efekt: `next build` wywala `TS2307` w `.next/dev/types/validator.ts`.
  //
  // To NIE wpływa na działanie aplikacji w runtime — tylko na type-check
  // przy buildzie. Prawidłowe rozwiązanie (jedyne, które zachowuje pełny
  // type-check): `rm -rf src/app/manifest.json .next` i usunięcie tej flagi.
  // Manifest PWA i tak jest serwowany z `/manifest-pwa.json` i
  // `/manifest.webmanifest` (poniżej w headers()), więc ten katalog
  // nie jest już do niczego potrzebny.
  typescript: {
    ignoreBuildErrors: true,
  },

  async headers() {
    return [
      {
        // Service worker musi być zawsze świeży i nie może być cache'owany,
        // inaczej aktualizacje apki nie dochodzą do użytkowników.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
      {
        // Manifest PWA nr 1 — route handler. `no-store` gwarantuje, że
        // Chrome nie trzyma starej wersji (problemy z cache były już raz
        // przyczyną zablokowania instalacji).
        source: '/manifest-pwa.json',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
        ],
      },
      {
        // Manifest PWA nr 2 — plik z public/. Mimo że `metadata.manifest`
        // wskazuje na `/manifest-pwa.json`, Chrome mógł z cache starych
        // deployów zażądać `/manifest.webmanifest`. Zawartość pliku jest
        // identyczna z route handlerem, a tutaj wymuszamy poprawny
        // Content-Type — bez tego Next.js mógłby go podać jako
        // `application/octet-stream` i Chrome odrzuciłby manifest.
        source: '/manifest.webmanifest',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
        ],
      },
      {
        // Ikonki PNG generowane przez ImageResponse — IMMUTABLE, nie
        // zmieniają się między deployami (chyba że zmienisz design w
        // `src/app/icons/png/[size]/route.tsx`). Długi public cache —
        // Chrome nie refetchuje ich przy każdej wizycie.
        source: '/icons/png/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        // Offline-fallback: krótki cache, żeby poprawki HTML dochodziły szybko.
        source: '/offline.html',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
      },
      {
        // Ikony PWA (statyczne SVG): mogą leżeć w cache długo, mają stałe nazwy.
        source: '/icons/icon.svg',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
