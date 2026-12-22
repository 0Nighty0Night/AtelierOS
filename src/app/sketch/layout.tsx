import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Draw now, no account — Atelier OS',
  description:
    'Open a blank page and draw today’s prompt right in your browser. No sign-up needed.',
  alternates: { canonical: '/sketch' },
  openGraph: { title: 'Draw now — Atelier OS', url: '/sketch', type: 'website' },
};

export default function SketchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
