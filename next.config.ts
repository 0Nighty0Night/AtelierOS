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

  // Build ID wstrzykiwany do klienta — używany przez
  // `register-service-worker.tsx` do budowania unikalnego query stringa
  // przy „bumpie” href linku manifestu. Patrz komentarz w komponencie:
  // Chrome keyuje błędy parsowania manifestu po URL, a my potrzebujemy
  // świeżego URL przy KAŻDYM załadowaniu strony.
  env: {
    NEXT_PUBLIC_BUILD_ID: (
      process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now())
    ).slice(0, 12),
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
        // Manifest PWA — statyczny plik z `public/`. Wymuszamy poprawny
        // Content-Type (Next.js domyślnie daje `application/json` dla .json,
        // Chrome to akceptuje, ale `application/manifest+json` jest
        // właściwym typem i eliminuje potencjalne problemy z pośrednikami,
        // które robią sniffing po MIME). `no-store` gwarantuje, że nawet
        // CDN/edge nie poda starej wersji.
        source: '/manifest-app.json',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
        ],
      },
      {
        // Ikonki PNG generowane przez ImageResponse — IMMUTABLE, nie
        // zmieniają się między deployami. Długi public cache.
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
