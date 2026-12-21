import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'The Wall — Atelier OS',
  alternates: { canonical: '/showcase' },
  openGraph: { title: 'The Wall — Atelier OS', url: '/showcase', type: 'website' },
  description:
    'Works picked by the Atelier OS community: drawings from daily practice, no filters and no AI.',
};

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
