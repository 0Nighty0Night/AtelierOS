/**
 * Mapowanie wiersza `public.profiles` (+ kilku liczników) na dane karty.
 *
 * Czysta funkcja — działa tak samo na serwerze i w kliencie, nie dotyka
 * Supabase. Dzięki temu stronę profilu wystarczy zmienić w jednym miejscu:
 * `buildArtistCardData(profile, { works, friends })` → `<ArtistCard … />`.
 *
 * Kolumny, z których korzystamy (migracje 0001 + 0010):
 *   id, display_name, avatar_url, tagline, location, mediums,
 *   skills, streak_count, created_at
 */

import {
  artistCardAverage,
  artistCardRankFromAverage,
  cleanArtistCardMediums,
  readArtistCardSkills,
  type ArtistCardRankId,
  type ArtistCardSkills,
} from './artist-card';

/** Minimalny kształt wiersza z `profiles` — wszystko opcjonalne. */
export interface ArtistCardProfileRow {
  id?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  tagline?: string | null;
  location?: string | null;
  mediums?: unknown;
  skills?: unknown;
  streak_count?: number | null;
  created_at?: string | null;
}

export interface ArtistCardCounts {
  works?: number | null;
  friends?: number | null;
}

export interface ArtistCardData {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  tagline: string | null;
  location: string | null;
  mediums: string[];
  rank: ArtistCardRankId;
  skills: ArtistCardSkills;
  streak: number;
  works: number | null;
  friends: number | null;
  daysSinceStart: number | null;
}

const MS_PER_DAY = 86_400_000;
const HANDLE_LENGTH = 8;

function clampCount(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  return v ? v : null;
}

/** Krótki, stabilny „handle” z uuid (bez myślników, 8 znaków). */
function shortHandle(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const clean = id.replace(/-/g, '').trim();
  return clean ? clean.slice(0, HANDLE_LENGTH).toUpperCase() : null;
}

function daysSince(iso: unknown, now: Date): number | null {
  if (typeof iso !== 'string') return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  const diff = now.getTime() - then;
  if (diff <= 0) return 0;
  return Math.floor(diff / MS_PER_DAY);
}

export function buildArtistCardData(
  row: ArtistCardProfileRow | null | undefined,
  counts: ArtistCardCounts = {},
  now: Date = new Date()
): ArtistCardData {
  const skills = readArtistCardSkills(row?.skills);
  const average = artistCardAverage(skills);

  return {
    name: cleanText(row?.display_name) ?? '',
    handle: shortHandle(row?.id),
    avatarUrl: cleanText(row?.avatar_url),
    tagline: cleanText(row?.tagline),
    location: cleanText(row?.location),
    mediums: cleanArtistCardMediums(row?.mediums),
    rank: artistCardRankFromAverage(average),
    skills,
    streak: clampCount(row?.streak_count) ?? 0,
    works: clampCount(counts.works),
    friends: clampCount(counts.friends),
    daysSinceStart: daysSince(row?.created_at, now),
  };
}
