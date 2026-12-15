/**
 * Styl karty artysty (układ i typografia) — osobny od palety kolorów.
 * Trzy style jak w interfejsie: Atelier, Cyberpunk, Japonia. Wybór w localStorage.
 */
import { ARTIST_CARD_RANK_IDS, type ArtistCardRankId } from './artist-card';
import type { ArtistCardPaletteId } from './artist-card-palette';

export const ARTIST_CARD_STYLES = ['atelier', 'cyber', 'japan'] as const;
export type ArtistCardStyleId = (typeof ARTIST_CARD_STYLES)[number];
export const DEFAULT_ARTIST_CARD_STYLE: ArtistCardStyleId = 'atelier';
export const ARTIST_CARD_STYLE_KEY = 'atelier-os:artist-card-style';

/** Paleta proponowana przy zmianie stylu (można ją potem zmienić). */
export const STYLE_PALETTE: Record<ArtistCardStyleId, ArtistCardPaletteId> = {
  atelier: 'atelier',
  cyber: 'neon',
  japan: 'sakura',
};

export function readArtistCardStyle(v: unknown): ArtistCardStyleId {
  return (ARTIST_CARD_STYLES as readonly string[]).includes(v as string)
    ? (v as ArtistCardStyleId)
    : DEFAULT_ARTIST_CARD_STYLE;
}

/** Zapisany wybór; bez niego — styl interfejsu strony, a w razie braku Atelier. */
export function loadArtistCardStyle(): ArtistCardStyleId {
  if (typeof window === 'undefined') return DEFAULT_ARTIST_CARD_STYLE;
  try {
    const saved = localStorage.getItem(ARTIST_CARD_STYLE_KEY);
    if (saved) return readArtistCardStyle(saved);
  } catch {}
  return readArtistCardStyle(document.documentElement.dataset.style);
}

export function saveArtistCardStyle(id: ArtistCardStyleId): void {
  try {
    localStorage.setItem(ARTIST_CARD_STYLE_KEY, id);
  } catch {}
}

/** Numer egzemplarza 0001–9999: stały dla danego handle/nazwy (jak numer na karcie kolekcjonerskiej). */
export function artistCardSerial(seed: string | null | undefined): string {
  let h = 2166136261;
  for (const ch of seed || 'atelier') h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return String((Math.abs(h) % 9999) + 1).padStart(4, '0');
}

/** Rzadkość 1–5 gwiazdek z rangi (8 rang → 5 stopni). */
export function artistCardRarity(rank: ArtistCardRankId): number {
  const i = Math.max(0, ARTIST_CARD_RANK_IDS.indexOf(rank));
  return Math.ceil(((i + 1) * 5) / ARTIST_CARD_RANK_IDS.length);
}
