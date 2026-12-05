import { NextResponse } from 'next/server';

/**
 * Manifest PWA pod NOWYM URL `/manifest-pwa.json`.
 *
 * Dlaczego nowy URL: Chrome keyuje „parse error” manifestu po URL i trzyma
 * ten werdykt agresywnie — nawet po wyczyszczeniu site data. Pod
 * `/manifest.webmanifest` wisiał stary błąd „Line: 1, column: 1, Syntax
 * error”, który blokował instalację, mimo że serwer zwracał poprawny JSON
 * (`200`, `application/manifest+json`, JSON.parse OK w fetchu). Nowy URL
 * gwarantuje, że Chrome pobiera i parsuje manifest ZUPEŁNIE od zera.
 *
 * Ikony: PNG 192 i 512 generowane przez `/icons/png/[size]/route.tsx`
 * (ImageResponse). SVG `sizes: "any"` zostawiam jako fallback, bo
 * Chrome bywa niekonsekwentny w traktowaniu SVG przy weryfikacji
 * instalowalności — PNG są bezdyskusyjne.
 *
 * `Cache-Control: no-store` — manifest NIGDY nie może być buforowany ani
 * przez przeglądarkę, ani przez CDN/edge hostingu. Inaczej zmiany
 * zawartości nie dochodzą do użytkowników.
 */
export function GET() {
  const manifest = {
    name: 'Atelier OS',
    short_name: 'Atelier OS',
    description:
      'Twoje centrum rozwoju artystycznego — mentor AI, dziennik praktyki i galeria prac.',
    lang: 'pl',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui', 'browser'],
    orientation: 'any',
    background_color: '#0d0c0b',
    theme_color: '#0d0c0b',
    categories: ['productivity', 'art', 'education'],
    icons: [
      {
        src: '/icons/png/192',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/png/512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/png/512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };

  return new NextResponse(JSON.stringify(manifest), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      // Manifest musi być zawsze świeży — bez tego Chrome trzyma stary
      // parse-result i blokuje instalację.
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}
