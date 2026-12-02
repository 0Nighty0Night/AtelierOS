export interface Rank {
  id: string;
  name: string;
  min: number;
  max: number;
  description: string;
}

export const RANKS: Rank[] = [
  {
    id: 'void',
    name: 'Pustka',
    min: 0,
    max: 10,
    description: 'pierwsze kroki, czysta kartka',
  },
  {
    id: 'adept',
    name: 'Adept',
    min: 11,
    max: 20,
    description: 'kiełkujące podstawy',
  },
  {
    id: 'apprentice',
    name: 'Czeladnik',
    min: 21,
    max: 35,
    description: 'linia się stabilizuje',
  },
  {
    id: 'craftsman',
    name: 'Rzemieślnik',
    min: 36,
    max: 50,
    description: 'świadome podstawy',
  },
  {
    id: 'artist',
    name: 'Artysta',
    min: 51,
    max: 65,
    description: 'kontrolowana praca',
  },
  {
    id: 'master',
    name: 'Mistrz',
    min: 66,
    max: 80,
    description: 'dopracowany detal',
  },
  {
    id: 'virtuoso',
    name: 'Wirtuoz',
    min: 81,
    max: 90,
    description: 'poziom profesjonalny',
  },
  {
    id: 'legend',
    name: 'Legenda',
    min: 91,
    max: 100,
    description: 'mistrzostwo w stylu',
  },
];

export function getRank(avg: number): Rank {
  const clamped = Math.max(0, Math.min(100, avg));
  return (
    RANKS.find((r) => clamped >= r.min && clamped <= r.max) ?? RANKS[0]
  );
}
