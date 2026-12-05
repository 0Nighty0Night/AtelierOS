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
        // Manifest PWA: belt & suspenders — route handler już ustawia
        // `Cache-Control: no-store`, ale nagłówek tutaj gwarantuje, że
        // nawet gdyby handler kiedyś zmienił zachowanie, Edge/CDN nie
        // poda przeglądarce starej wersji.
        source: '/manifest.json',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
        ],
      },
      {
        // Offline-fallback: krótki cache, żeby poprawki HTML dochodziły szybko.
        source: '/offline.html',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
      },
      {
        // Ikony PWA: mogą leżeć w cache długo, mają stałe nazwy.
        source: '/icons/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
