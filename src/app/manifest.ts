import type { MetadataRoute } from 'next';

/**
 * Manifest PWA — serwowany pod `/manifest.webmanifest` przez Next.js,
 * z poprawnym Content-Type `application/manifest+json`.
 *
 * Wcześniej manifest leżał w `public/manifest.webmanifest` i polegał na
 * nadpisaniu Content-Type przez `headers()` w `next.config.ts`. Dla plików
 * z `public/` to nadpisanie w Next.js 16 bywa zawodne — Chrome odrzucał
 * manifest i nie pokazywał promptu instalacji.
 *
 * Ikony: SVG z `sizes: "any"` jest akceptowany przez Chrome jako ikona
 * instalowalna. Nie deklarujemy tu PNG, których fizycznie nie ma
 * (wcześniej manifest wskazywał na /icons/icon-192.png i /icons/icon-512.png,
 * które zwracały 404 — dodatkowy szum w DevTools).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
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
}
