import { NextResponse } from 'next/server';

/**
 * Manifest PWA serwowany pod dedykowanym, nowym URL `/manifest.json`.
 *
 * Powód zmiany URL: Chrome cache'ował stary (pusty) response pod
 * `/manifest.webmanifest` z poprzednich deployów i odmawiał jego
 * odparsowania (błąd „Syntax error at line 1, column 1” w konsoli),
 * przez co przeglądarka nie uznawała aplikacji za instalowalną.
 * Nowy URL = brak historii cache = Chrome pobiera świeży manifest.
 *
 * `Cache-Control: no-store` — manifest NIGDY nie powinien być cache'owany,
 * żeby zmiany były natychmiast widoczne bez czyszczenia danych witryny.
 *
 * Ikony: SVG z `sizes: "any"` jest akceptowany przez Chrome jako ikona
 * instalowalna. Nie deklarujemy tu PNG, których fizycznie nie ma.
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
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };

  return new NextResponse(JSON.stringify(manifest), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}
