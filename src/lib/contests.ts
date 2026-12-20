import { z } from 'zod';
import { GALLERY_IMAGE_MAX_CHARS } from '@/lib/constants';

/**
 * Konkursy (migracja 0046). Wspólne typy, fazy i walidacja — bez zależności
 * od Next i Supabase, żeby dało się je używać po obu stronach i w testach.
 */

export type ContestStatus = 'draft' | 'published' | 'closed';

/**
 * Faza konkursu liczona z dat i statusu:
 *  - `draft`     — szkic, widzi tylko admin,
 *  - `upcoming`  — opublikowany, ale jeszcze się nie zaczął,
 *  - `open`      — można wrzucać prace i głosować,
 *  - `voting`    — zgłoszenia zamknięte, trwa głosowanie,
 *  - `finished`  — koniec; ranking jest ostateczny.
 */
export type ContestPhase = 'draft' | 'upcoming' | 'open' | 'voting' | 'finished';

export interface ContestDates {
  status: ContestStatus;
  starts_at: string;
  submissions_end_at: string;
  voting_end_at: string;
}

export function contestPhase(c: ContestDates, now: Date = new Date()): ContestPhase {
  if (c.status === 'draft') return 'draft';
  const t = now.getTime();
  if (c.status === 'closed' || t >= Date.parse(c.voting_end_at)) return 'finished';
  if (t < Date.parse(c.starts_at)) return 'upcoming';
  if (t < Date.parse(c.submissions_end_at)) return 'open';
  return 'voting';
}

export const canSubmitIn = (p: ContestPhase) => p === 'open';
export const canVoteIn = (p: ContestPhase) => p === 'open' || p === 'voting';

/** Czy pokazywać średnie i ranking (opcja „ukryj oceny do końca”). */
export function scoresVisible(c: { hide_scores: boolean }, phase: ContestPhase, isAdmin = false) {
  return isAdmin || !c.hide_scores || phase === 'finished';
}

/** Publiczny opis konkursu (bez pól administracyjnych). */
export interface ContestSummary {
  id: string;
  slug: string;
  title: string;
  topic: string;
  tagline: string;
  prize: string;
  cover_image: string | null;
  status: ContestStatus;
  phase: ContestPhase;
  starts_at: string;
  submissions_end_at: string;
  voting_end_at: string;
  entry_count: number;
}

export interface ContestDetail extends ContestSummary {
  description: string;
  rules: string;
  hide_scores: boolean;
  scores_visible: boolean;
}

export interface ContestAuthor {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface ContestEntry {
  id: string;
  title: string;
  note: string;
  image: string;
  created_at: string;
  author: ContestAuthor;
  /** null, gdy oceny są ukryte do końca konkursu */
  vote_count: number | null;
  avg_stars: number | null;
  score: number | null;
  /** miejsce w rankingu (1 = najlepsza), null przy ukrytych ocenach */
  rank: number | null;
  is_mine: boolean;
  /** moja ocena 1–5 albo null */
  my_stars: number | null;
}

export interface AdminContest extends ContestDetail {
  show_on_landing: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScoreRow {
  entry_id: string;
  vote_count: number;
  score: number | string;
  created_at: string;
}

/**
 * Ranking: wyższy wynik (średnia wygładzona z widoku), przy remisie więcej
 * głosów, potem wcześniejsze zgłoszenie. Zwraca mapę entry_id → miejsce.
 */
export function rankEntries(rows: ScoreRow[]): Map<string, number> {
  const sorted = [...rows].sort(
    (a, b) =>
      Number(b.score) - Number(a.score) ||
      b.vote_count - a.vote_count ||
      Date.parse(a.created_at) - Date.parse(b.created_at)
  );
  return new Map(sorted.map((r, i) => [r.entry_id, i + 1]));
}

/** „Smoki i Ogień!” → „smoki-i-ogien”. Pusty wynik → null. */
export function slugify(input: string): string | null {
  const s = input
    .normalize('NFKD')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return s.length >= 3 ? s : null;
}

/* Walidacja ---------------------------------------------------------------- */

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const coverSchema = z
  .string()
  .max(GALLERY_IMAGE_MAX_CHARS)
  .refine((v) => /^data:image\/(png|jpe?g|webp);base64,/i.test(v), 'unsupported image payload');
const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'invalid date');

const contestFields = {
  slug: z.string().trim().toLowerCase().min(3).max(60).regex(SLUG_RE),
  title: z.string().trim().min(3).max(120),
  topic: z.string().trim().max(120),
  tagline: z.string().trim().max(200),
  description: z.string().trim().max(4000),
  rules: z.string().trim().max(4000),
  prize: z.string().trim().max(300),
  coverImage: coverSchema.nullable(),
  showOnLanding: z.boolean(),
  hideScores: z.boolean(),
  startsAt: isoDate,
  submissionsEndAt: isoDate,
  votingEndAt: isoDate,
};

const datesOk = (v: { startsAt?: string; submissionsEndAt?: string; votingEndAt?: string }) =>
  !v.startsAt ||
  !v.submissionsEndAt ||
  !v.votingEndAt ||
  (Date.parse(v.submissionsEndAt) > Date.parse(v.startsAt) &&
    Date.parse(v.votingEndAt) >= Date.parse(v.submissionsEndAt));

/** `POST /api/admin/contests` — nowy konkurs zawsze startuje jako szkic. */
export const createContestBodySchema = z
  .object({
    ...contestFields,
    slug: contestFields.slug.optional(),
    topic: contestFields.topic.default(''),
    tagline: contestFields.tagline.default(''),
    description: contestFields.description.default(''),
    rules: contestFields.rules.default(''),
    prize: contestFields.prize.default(''),
    coverImage: contestFields.coverImage.default(null),
    showOnLanding: contestFields.showOnLanding.default(true),
    hideScores: contestFields.hideScores.default(false),
    startsAt: isoDate.optional(),
  })
  .refine(datesOk, { message: 'dates_order', path: ['votingEndAt'] });

/** `PATCH /api/admin/contests/[id]` — dowolny podzbiór pól i/lub status. */
export const updateContestBodySchema = z
  .object({
    ...contestFields,
    status: z.enum(['draft', 'published', 'closed']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'empty')
  .refine(datesOk, { message: 'dates_order', path: ['votingEndAt'] });

/** Pola formularza → kolumny tabeli `contests`. */
export function contestColumns(v: Partial<z.infer<typeof updateContestBodySchema>>) {
  const map: Record<string, string> = {
    slug: 'slug', title: 'title', topic: 'topic', tagline: 'tagline',
    description: 'description', rules: 'rules', prize: 'prize',
    coverImage: 'cover_image', showOnLanding: 'show_on_landing', hideScores: 'hide_scores',
    startsAt: 'starts_at', submissionsEndAt: 'submissions_end_at', votingEndAt: 'voting_end_at',
    status: 'status',
  };
  const out: Record<string, unknown> = {};
  for (const [k, col] of Object.entries(map)) {
    const val = (v as Record<string, unknown>)[k];
    if (val === undefined) continue;
    out[col] = k.endsWith('At') && typeof val === 'string' ? new Date(val).toISOString() : val;
  }
  return out;
}

/** `POST /api/contests/[slug]/entries` — obraz z galerii ALBO wgrany plik. */
export const createEntryBodySchema = z
  .object({
    title: z.string().trim().max(80).default(''),
    note: z.string().trim().max(500).default(''),
    galleryItemId: z.string().uuid().optional(),
    imageData: z
      .string()
      .max(GALLERY_IMAGE_MAX_CHARS)
      .refine((v) => /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v), 'unsupported image payload')
      .optional(),
  })
  .refine((v) => !!v.galleryItemId !== !!v.imageData, 'exactly_one_image');

/** `POST /api/contests/entries/[id]/vote`. */
export const voteBodySchema = z.object({ stars: z.number().int().min(1).max(5) });
