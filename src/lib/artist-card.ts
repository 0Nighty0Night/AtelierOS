/**
 * Karta artysty — czysta logika, bez Reacta i bez Supabase.
 *
 * Karta jest wyłącznie prezentacją danych, które aplikacja już ma:
 * nick/handle, ranga, 6 pasków umiejętności (0–100) i kilka liczników.
 * Z tych samych danych liczymy:
 *  - średnią (średnia z 6 pasków),
 *  - „klasę postaci” — z trzech najmocniejszych umiejętności,
 *  - rangę ze średniej (fallback, gdy strona nie poda rangi z bazy),
 *  - listę „ekwipunku” (mediums) przefiltrowaną do znanych id.
 *
 * Plik nie zna typów z bazy, więc można go importować zarówno w komponencie
 * klienckim, jak i w route handlerze (np. przy eksporcie PNG).
 */

import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { DRAWING_MEDIA_IDS, drawingOptionKey } from '@/lib/drawing-profile';

/** Kolejność ma znaczenie — to kanoniczna kolejność osi radaru i sortowania. */
export const ARTIST_CARD_SKILL_IDS = [
  'anatomy',
  'pose',
  'line',
  'color',
  'light',
  'detail',
] as const;

export type ArtistCardSkillId = (typeof ARTIST_CARD_SKILL_IDS)[number];

export type ArtistCardSkills = Record<ArtistCardSkillId, number>;

export const ARTIST_CARD_RANK_IDS = [
  'void',
  'adept',
  'apprentice',
  'craftsman',
  'artist',
  'master',
  'virtuoso',
  'legend',
] as const;

export type ArtistCardRankId = (typeof ARTIST_CARD_RANK_IDS)[number];

/**
 * 20 możliwych klas — po jednej na każdą kombinację 3 z 6 umiejętności.
 * Identyfikator to zawsze trzy id umiejętności w kolejności kanonicznej
 * (patrz ARTIST_CARD_SKILL_IDS), sklejone myślnikiem.
 */
export const ARTIST_CARD_CLASS_IDS = [
  'anatomy-pose-line',
  'anatomy-pose-light',
  'anatomy-pose-color',
  'anatomy-pose-detail',
  'anatomy-line-light',
  'anatomy-line-color',
  'anatomy-line-detail',
  'anatomy-light-color',
  'anatomy-light-detail',
  'anatomy-color-detail',
  'pose-line-light',
  'pose-line-color',
  'pose-line-detail',
  'pose-light-color',
  'pose-light-detail',
  'pose-color-detail',
  'line-light-color',
  'line-light-detail',
  'line-color-detail',
  'light-color-detail',
] as const;

export type ArtistCardClassId = (typeof ARTIST_CARD_CLASS_IDS)[number];

export const EMPTY_ARTIST_CARD_SKILLS: ArtistCardSkills = {
  anatomy: 0,
  pose: 0,
  line: 0,
  color: 0,
  light: 0,
  detail: 0,
};

/**
 * Progi rangi liczone ze średniej (0–100). Kolejność malejąca — pierwszy
 * pasujący próg wygrywa. To fallback dla karty; jeśli aplikacja ma własny
 * helper rangi, podaj gotowe id w propsie `rank`.
 */
export const ARTIST_CARD_RANK_THRESHOLDS: readonly {
  id: ArtistCardRankId;
  min: number;
}[] = [
  { id: 'legend', min: 95 },
  { id: 'virtuoso', min: 85 },
  { id: 'master', min: 72 },
  { id: 'artist', min: 58 },
  { id: 'craftsman', min: 44 },
  { id: 'apprentice', min: 28 },
  { id: 'adept', min: 12 },
  { id: 'void', min: 0 },
];

function clampSkill(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Normalizuje dowolny kształt (profil z bazy, props) do 6 liczb 0–100. */
export function readArtistCardSkills(input: unknown): ArtistCardSkills {
  const source = (input ?? {}) as Record<string, unknown>;
  const out: ArtistCardSkills = { ...EMPTY_ARTIST_CARD_SKILLS };
  for (const id of ARTIST_CARD_SKILL_IDS) {
    out[id] = clampSkill(source[id]);
  }
  return out;
}

export function isArtistCardEmpty(skills: ArtistCardSkills): boolean {
  return ARTIST_CARD_SKILL_IDS.every((id) => skills[id] === 0);
}

export function artistCardAverage(skills: ArtistCardSkills): number {
  const sum = ARTIST_CARD_SKILL_IDS.reduce((acc, id) => acc + skills[id], 0);
  return Math.round(sum / ARTIST_CARD_SKILL_IDS.length);
}

/** Ranga wyliczona ze średniej — deterministyczny fallback. */
export function artistCardRankFromAverage(
  average: number
): ArtistCardRankId {
  const value = Number.isFinite(average) ? average : 0;
  for (const entry of ARTIST_CARD_RANK_THRESHOLDS) {
    if (value >= entry.min) return entry.id;
  }
  return 'void';
}

/**
 * Najmocniejsze umiejętności (malejąco). Zera odpadają, remisy rozstrzyga
 * kolejność kanoniczna, więc wynik jest deterministyczny.
 */
export function artistCardTopSkills(
  skills: ArtistCardSkills,
  count = 3
): ArtistCardSkillId[] {
  return ARTIST_CARD_SKILL_IDS.filter((id) => skills[id] > 0)
    .slice()
    .sort((a, b) => skills[b] - skills[a])
    .slice(0, count);
}

/** Klasa postaci z trzech najmocniejszych umiejętności (null, gdy brak danych). */
export function artistCardClassIdFromSkills(
  skills: ArtistCardSkills
): ArtistCardClassId | null {
  const top = artistCardTopSkills(skills, 3);
  if (top.length < 3) return null;

  const canonical = top
    .slice()
    .sort(
      (a, b) =>
        ARTIST_CARD_SKILL_IDS.indexOf(a) - ARTIST_CARD_SKILL_IDS.indexOf(b)
    )
    .join('-');

  return (ARTIST_CARD_CLASS_IDS as readonly string[]).includes(canonical)
    ? (canonical as ArtistCardClassId)
    : null;
}

export function clampRankId(value: unknown): ArtistCardRankId | null {
  return typeof value === 'string' &&
    (ARTIST_CARD_RANK_IDS as readonly string[]).includes(value)
    ? (value as ArtistCardRankId)
    : null;
}

/**
 * Mediums z profilu (kolumna text[]) przefiltrowane do znanych id — dzięki
 * temu na karcie nigdy nie wyląduje surowy, nieprzetłumaczalny string.
 */
export function cleanArtistCardMediums(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (!id || out.includes(id)) continue;
    if (!(DRAWING_MEDIA_IDS as readonly string[]).includes(id)) continue;
    out.push(id);
  }
  return out;
}

// ---- Klucze i18n ----

export function artistCardSkillKey(id: ArtistCardSkillId): TranslationKey {
  return `skill.${id}` as unknown as TranslationKey;
}

export function artistCardRankNameKey(rank: ArtistCardRankId): TranslationKey {
  return `rank.${rank}.name` as unknown as TranslationKey;
}

export function artistCardRankDescriptionKey(
  rank: ArtistCardRankId
): TranslationKey {
  return `rank.${rank}.description` as unknown as TranslationKey;
}

export function artistCardClassNameKey(
  classId: ArtistCardClassId
): TranslationKey {
  return `artistCard.class.${classId}` as unknown as TranslationKey;
}

/** Etykieta medium („ekwipunku”) — reużywa kluczy z profilu rysunku. */
export function artistCardMediumKey(id: string): TranslationKey {
  return drawingOptionKey('media', id);
}
