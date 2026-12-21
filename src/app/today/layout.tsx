import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Daily drawing — Atelier OS',
  alternates: { canonical: '/today' },
  openGraph: { title: 'Daily drawing — Atelier OS', url: '/today', type: 'website' },
  description:
    'A daily drawing prompt with a timer: one subject and one constraint, the same for everyone. Day after day, no AI.',
};

export default function TodayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
