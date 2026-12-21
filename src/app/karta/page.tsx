import type { Metadata } from 'next';
import { ArtistCardSection } from '@/components/artist-card-section';

export const metadata: Metadata = {
  title: 'Artist card · Atelier OS',
  description:
    'Your RPG-style artist card: rank, skill radar and a character class drawn from your three strongest stats.',
};

export default function ArtistCardPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <ArtistCardSection />
    </main>
  );
}
