import { NextResponse } from 'next/server';

/**
 * Manifest PWA pod `/manifest-data` (bez rozszerzenia — unikamy też
 * konfliktu z zarezerwowanymi nazwami metadanych `manifest.json` /
 * `manifest.webmanifest` w App Routerze).
 *
 * URL jest wersjonowany po stronie konsumenta (layout dodaje `?v=<build>`),
 * więc każdy deploy ma świeży klucz. Chrome keyuje błędy parsowania
 * manifestu PO URL — bug „Line: 1, column: 1, Syntax error” pojawiał się
 * mimo poprawnego JSON-a, bo pod tym samym URL wcześniej poleciała zepsuta
 * odpowiedź i Chrome trzymał ten werdykt w cache.
 *
 * Zawartość jest ŚWIADOMIE ASCII-only (bez em-dash, bez znaków spoza
 * zakresu U+0000-U+007F w `description`) — wykluczamy w ten sposób
 * jakąkolwiek możliwość, że wina leży po stronie kodowania.
 *
 * `Cache-Control: no-store` + `Pragma: no-cache` + `Expires: 0` —
 * manifest NIGDY nie może być buforowany, ani przez przeglądarkę,
 * ani przez CDN/edge hostingu.
 */
export function GET() {
  const manifest = {
    name: 'Atelier OS',
    short_name: 'Atelier OS',
    description:
      'Twoje centrum rozwoju artystycznego - mentor AI, dziennik praktyki i galeria prac.',
    lang: 'pl',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#0d0c0b',
    theme_color: '#0d0c0b',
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
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}
