import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? 'https://atelieros.dev';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, MetadataRoute.Sitemap[number]['changeFrequency'], number][] = [
    ['/', 'weekly', 1],
    ['/today', 'daily', 0.9],
    ['/showcase', 'daily', 0.8],
    ['/register', 'monthly', 0.6],
    ['/privacy', 'yearly', 0.2],
    ['/terms', 'yearly', 0.2],
    ['/contact', 'yearly', 0.2],
  ];
  return pages.map(([path, changeFrequency, priority]) => ({
    url: `${BASE}${path}`,
    changeFrequency,
    priority,
  }));
}
