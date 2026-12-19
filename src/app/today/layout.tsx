import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rysunek dnia — Atelier OS',
  alternates: { canonical: '/today' },
  openGraph: { title: 'Rysunek dnia — Atelier OS', url: '/today', type: 'website' },
  description:
    'Codzienne zadanie rysunkowe z timerem: temat i jedno ograniczenie, to samo dla wszystkich. Dzień po dniu, bez AI.',
};

export default function TodayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
