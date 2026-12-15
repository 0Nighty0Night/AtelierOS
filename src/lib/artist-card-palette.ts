/**
 * Palety karty artysty.
 *
 * Karta ma pięć wariantów kolorystycznych. Paleta jest wyłącznie zestawem
 * kolorów — nie zna Reacta ani canvasu, więc można jej użyć zarówno w DOM
 * (przez CSS variables ustawiane na korzeniu karty), jak i w eksporcie PNG.
 *
 * Wybór trzymamy w localStorage: nie wymaga nowej kolumny w `profiles`,
 * więc działa od razu, bez migracji bazy.
 */

import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

export const ARTIST_CARD_PALETTE_IDS = [
  'atelier',
  'midnight',
  'sakura',
  'forest',
  'violet',
  'neon',
] as const;

export type ArtistCardPaletteId = (typeof ARTIST_CARD_PALETTE_IDS)[number];

export interface ArtistCardPalette {
  id: ArtistCardPaletteId;
  /** Tło karty. */
  bg: string;
  /** Tło avataru i paneli (logo, statystyki). */
  panel: string;
  /** Akcent główny: ranga, ramki, siatka radaru. */
  gold: string;
  /** Jaśniejszy akcent: wartości, wypełnienia, punkty radaru. */
  goldLight: string;
  /** Kolor tekstu i separatorów. */
  ink: string;
}

export const ARTIST_CARD_PALETTES: Record<
  ArtistCardPaletteId,
  ArtistCardPalette
> = {
  atelier: {
    id: 'atelier',
    bg: '#0f0d0c',
    panel: '#1b1714',
    gold: '#c9a227',
    goldLight: '#e8c96a',
    ink: '#f6ecd7',
  },
  midnight: {
    id: 'midnight',
    bg: '#0a0e1a',
    panel: '#141a2e',
    gold: '#5b8def',
    goldLight: '#9db8f0',
    ink: '#e8eef7',
  },
  sakura: {
    id: 'sakura',
    bg: '#1a0f14',
    panel: '#2a1a20',
    gold: '#e88fa3',
    goldLight: '#f5b8c4',
    ink: '#fbe9ee',
  },
  forest: {
    id: 'forest',
    bg: '#0a140f',
    panel: '#18261c',
    gold: '#6fae6a',
    goldLight: '#a8d8a3',
    ink: '#e9f3e6',
  },
  neon: {
    id: 'neon',
    bg: '#05090c',
    panel: '#0b161b',
    gold: '#2bd4e6',
    goldLight: '#f2d84a',
    ink: '#e6fbff',
  },
  violet: {
    id: 'violet',
    bg: '#0f0a18',
    panel: '#1c1530',
    gold: '#9b6fdb',
    goldLight: '#c9a3f0',
    ink: '#f2ebfb',
  },
};

export const DEFAULT_ARTIST_CARD_PALETTE: ArtistCardPaletteId = 'atelier';
export const ARTIST_CARD_PALETTE_STORAGE_KEY = 'atelier-os:artist-card-palette';

export function isArtistCardPaletteId(
  value: unknown
): value is ArtistCardPaletteId {
  return (
    typeof value === 'string' &&
    (ARTIST_CARD_PALETTE_IDS as readonly string[]).includes(value)
  );
}

export function readArtistCardPalette(value: unknown): ArtistCardPaletteId {
  return isArtistCardPaletteId(value)
    ? value
    : DEFAULT_ARTIST_CARD_PALETTE;
}

export function loadArtistCardPalette(): ArtistCardPaletteId {
  if (typeof window === 'undefined') return DEFAULT_ARTIST_CARD_PALETTE;
  try {
    return readArtistCardPalette(
      window.localStorage.getItem(ARTIST_CARD_PALETTE_STORAGE_KEY)
    );
  } catch {
    return DEFAULT_ARTIST_CARD_PALETTE;
  }
}

export function saveArtistCardPalette(id: ArtistCardPaletteId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ARTIST_CARD_PALETTE_STORAGE_KEY, id);
  } catch {
    // Prywatny tryb przeglądarki — wybór nie zostanie zapamiętany.
  }
}

/**
 * Zestaw CSS variables ustawianych na korzeniu karty. Wszystkie kolory
 * wnętrza karty (DOM i klasy Tailwinda z arbitrary values) czytają je przez
 * `var(--card-*)`, więc zmiana palety to jedno miejsce.
 */
export function artistCardPaletteStyle(
  id: ArtistCardPaletteId
): Record<string, string> {
  const p = ARTIST_CARD_PALETTES[id];
  return {
    '--card-bg': p.bg,
    '--card-panel': p.panel,
    '--card-gold': p.gold,
    '--card-gold-light': p.goldLight,
    '--card-ink': p.ink,
  };
}

/** Klucz i18n dla nazwy palety, np. artistCard.palette.atelier. */
export function artistCardPaletteKey(
  id: ArtistCardPaletteId
): TranslationKey {
  return `artistCard.palette.${id}` as unknown as TranslationKey;
}
