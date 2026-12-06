import type { Metadata } from 'next';
import { ArtistCardSection } from '@/components/artist-card-section';

export const metadata: Metadata = {
  title: 'Karta artysty · Atelier OS',
  description:
    'Twoja artystyczna karta w stylu RPG — ranga, radar umiejętności i klasa postaci z trzech najmocniejszych statystyk.',
};

export default function ArtistCardPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <ArtistCardSection />
    </main>
  );
}
