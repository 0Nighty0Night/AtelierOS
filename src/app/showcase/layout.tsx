import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Wystawa — Atelier OS',
  alternates: { canonical: '/showcase' },
  openGraph: { title: 'Wystawa — Atelier OS', url: '/showcase', type: 'website' },
  description:
    'Prace wybrane przez społeczność Atelier OS: rysunki z codziennej praktyki, bez filtrów i bez AI.',
};

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
