import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://atelieros.dev';

// Indeksujemy tylko strony publiczne; konto, API i panel zostają poza wyszukiwarkami.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/showcase', '/today', '/portfolio/', '/privacy', '/terms', '/contact'],
        disallow: ['/api/', '/admin', '/settings', '/auth', '/onboarding', '/reset-password'],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
