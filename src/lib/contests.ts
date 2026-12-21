import { z } from 'zod';
import { isSafeImageDataUrl } from '@/lib/image-data-url';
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

export type RankingMethod = 'weighted' | 'average' | 'total';
export type EntrySource = 'any' | 'gallery' | 'upload';
export type VotingAudience = 'everyone' | 'entrants';
export type ResultsMode = 'auto' | 'manual';

/**
 * Zasady konkursu (migracja 0047). Nazwy jak kolumny w bazie.
 *  - `ranking_method`: `weighted` — średnia wygładzona (3 wirtualne głosy po
 *    3★), `average` — zwykła średnia, `total` — suma gwiazdek,
 *  - `min_votes_to_win`: praca z mniejszą liczbą ocen nie wchodzi do rankingu,
 *  - `min_entries`: przy mniejszej liczbie ważnych prac konkurs „nie odbył się”,
 *  - `results_mode`: `manual` — po końcu wyniki czekają na zatwierdzenie admina.
 */
export interface ContestRules {
  ranking_method: RankingMethod;
  min_votes_to_win: number;
  winners_count: number;
  min_entries: number;
  max_entries: number | null;
  entrant_min_account_days: number;
  voter_min_account_days: number;
  entry_source: EntrySource;
  allow_withdraw: boolean;
  voting_audience: VotingAudience;
  allow_vote_change: boolean;
  anonymous_entries: boolean;
  hide_scores: boolean;
  results_mode: ResultsMode;
  prizes: string[];
}

export const DEFAULT_RULES: ContestRules = {
  ranking_method: 'weighted',
  min_votes_to_win: 3,
  winners_count: 3,
  min_entries: 0,
  max_entries: null,
  entrant_min_account_days: 0,
  voter_min_account_days: 0,
  entry_source: 'any',
  allow_withdraw: true,
  voting_audience: 'everyone',
  allow_vote_change: true,
  anonymous_entries: false,
  hide_scores: false,
  results_mode: 'auto',
  prizes: [],
};

interface ResultsFlags {
  hide_scores: boolean;
  results_mode?: ResultsMode;
  results_published_at?: string | null;
}

/** Wyniki po końcu, ale tryb ręczny i admin ich jeszcze nie zatwierdził. */
export const resultsPending = (c: ResultsFlags, phase: ContestPhase) =>
  phase === 'finished' && c.results_mode === 'manual' && !c.results_published_at;

/**
 * Czy pokazywać średnie i ranking: ukryte przy „głosowaniu w ciemno” do końca
 * oraz po końcu, dopóki admin nie zatwierdzi wyników (tryb ręczny).
 */
export function scoresVisible(c: ResultsFlags, phase: ContestPhase, isAdmin = false) {
  if (isAdmin) return true;
  if (phase === 'finished') return !resultsPending(c, phase);
  return !c.hide_scores;
}

/**
 * Stan wyników dla widoku:
 *  - `hidden`  — głosowanie w ciemno, trwa,
 *  - `live`    — ranking na żywo,
 *  - `pending` — koniec, wyniki w weryfikacji (tryb ręczny),
 *  - `final`   — wyniki ostateczne,
 *  - `void`    — koniec, za mało ważnych prac: konkurs bez zwycięzców.
 */
export type ResultsState = 'hidden' | 'live' | 'pending' | 'final' | 'void';

export function resultsState(
  c: ResultsFlags & { min_entries?: number },
  phase: ContestPhase,
  validEntries: number
): ResultsState {
  if (phase !== 'finished') return c.hide_scores ? 'hidden' : 'live';
  if (resultsPending(c, phase)) return 'pending';
  if (validEntries < (c.min_entries ?? 0)) return 'void';
  return 'final';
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
  /** liczba ważnych (niezdyskwalifikowanych) prac */
  entry_count: number;
  winners_count: number;
  /** nagrody za kolejne miejsca: [0] = 1. miejsce */
  prizes: string[];
  results_state: ResultsState;
}

export interface ContestDetail extends ContestSummary {
  description: string;
  rules: string;
  hide_scores: boolean;
  scores_visible: boolean;
  /** pełne zasady do pokazania uczestnikom („Regulamin w skrócie”) */
  settings: ContestRules;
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
  /**
   * miejsce w rankingu (1 = najlepsza) wśród prac spełniających warunki;
   * null przy ukrytych ocenach albo gdy praca ma za mało ocen
   */
  rank: number | null;
  /** czy praca ma dość ocen, by walczyć o podium (null przy ukrytych ocenach) */
  eligible: boolean | null;
  /** ile ocen brakuje do progu (0, gdy spełniony; null przy ukrytych ocenach) */
  votes_needed: number | null;
  /** zajmuje nagradzane miejsce (tylko gdy wyniki są widoczne) */
  is_winner: boolean;
  /** wyróżnienie nadane przez admina, np. „Wybór jury” */
  award: string | null;
  /** autor ukryty do końca konkursu (opcja „anonimowe prace”) */
  anonymous: boolean;
  /** widzi tylko autor i admin */
  disqualified: boolean;
  disqualified_reason: string | null;
  is_mine: boolean;
  /** moja ocena 1–5 albo null */
  my_stars: number | null;
}

export interface AdminContest extends ContestDetail {
  show_on_landing: boolean;
  results_published_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScoreRow {
  entry_id: string;
  vote_count: number;
  score: number | string;
  created_at: string;
  sum_stars?: number;
  disqualified?: boolean;
}

/** Wynik pracy według wybranej metody rankingu. */
export function entryScore(r: ScoreRow, method: RankingMethod): number {
  const n = r.vote_count;
  const sum = r.sum_stars ?? (n > 0 ? Number(r.score) * (n + 3) - 9 : 0);
  if (method === 'total') return sum;
  if (method === 'average') return n > 0 ? Math.round((sum / n) * 10000) / 10000 : 0;
  return Math.round(((sum + 9) / (n + 3)) * 10000) / 10000;
}

export interface Standing {
  score: number;
  eligible: boolean;
  votes_needed: number;
  /** miejsce wśród prac spełniających warunki; null dla pozostałych */
  rank: number | null;
}

/**
 * Pełna tabela: wynik według metody, próg minimalnej liczby ocen (zawsze co
 * najmniej 1 — praca bez ocen nie wygrywa) i miejsca tylko dla prac, które
 * go spełniają. Zdyskwalifikowane nie dostają miejsca. Remis: więcej głosów,
 * potem wcześniejsze zgłoszenie.
 */
export function computeStandings(
  rows: ScoreRow[],
  rules: Pick<ContestRules, 'ranking_method' | 'min_votes_to_win'>
): Map<string, Standing> {
  const threshold = Math.max(1, rules.min_votes_to_win);
  const scored = rows.map((r) => ({
    r,
    score: entryScore(r, rules.ranking_method),
    eligible: !r.disqualified && r.vote_count >= threshold,
  }));
  const ranked = scored
    .filter((x) => x.eligible)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.r.vote_count - a.r.vote_count ||
        Date.parse(a.r.created_at) - Date.parse(b.r.created_at)
    );
  const place = new Map(ranked.map((x, i) => [x.r.entry_id, i + 1]));
  return new Map(
    scored.map((x) => [
      x.r.entry_id,
      {
        score: x.score,
        eligible: x.eligible,
        votes_needed: x.r.disqualified ? 0 : Math.max(0, threshold - x.r.vote_count),
        rank: place.get(x.r.entry_id) ?? null,
      },
    ])
  );
}

/**
 * Kolejność „najlepsze”: najpierw prace z miejscem, potem bez progu (wg wyniku,
 * potem liczby głosów), na końcu zdyskwalifikowane.
 */
export function compareStandings(
  a: ScoreRow,
  b: ScoreRow,
  st: Map<string, Standing>
): number {
  const sa = st.get(a.entry_id);
  const sb = st.get(b.entry_id);
  const da = a.disqualified ? 1 : 0;
  const db = b.disqualified ? 1 : 0;
  if (da !== db) return da - db;
  const ra = sa?.rank ?? Infinity;
  const rb = sb?.rank ?? Infinity;
  if (ra !== rb) return ra - rb;
  return (
    (sb?.score ?? 0) - (sa?.score ?? 0) ||
    b.vote_count - a.vote_count ||
    Date.parse(a.created_at) - Date.parse(b.created_at)
  );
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
  rankingMethod: z.enum(['weighted', 'average', 'total']),
  minVotesToWin: z.number().int().min(0).max(1000),
  winnersCount: z.number().int().min(1).max(10),
  minEntries: z.number().int().min(0).max(1000),
  maxEntries: z.number().int().min(1).max(100000).nullable(),
  entrantMinAccountDays: z.number().int().min(0).max(3650),
  voterMinAccountDays: z.number().int().min(0).max(3650),
  entrySource: z.enum(['any', 'gallery', 'upload']),
  allowWithdraw: z.boolean(),
  votingAudience: z.enum(['everyone', 'entrants']),
  allowVoteChange: z.boolean(),
  anonymousEntries: z.boolean(),
  resultsMode: z.enum(['auto', 'manual']),
  prizes: z.array(z.string().trim().max(200)).max(10),
};

/** Puste nagrody na końcu listy nic nie znaczą — obcinamy je. */
const trimPrizes = (p: string[]) => {
  const out = [...p];
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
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
    rankingMethod: contestFields.rankingMethod.default(DEFAULT_RULES.ranking_method),
    minVotesToWin: contestFields.minVotesToWin.default(DEFAULT_RULES.min_votes_to_win),
    winnersCount: contestFields.winnersCount.default(DEFAULT_RULES.winners_count),
    minEntries: contestFields.minEntries.default(DEFAULT_RULES.min_entries),
    maxEntries: contestFields.maxEntries.default(null),
    entrantMinAccountDays: contestFields.entrantMinAccountDays.default(0),
    voterMinAccountDays: contestFields.voterMinAccountDays.default(0),
    entrySource: contestFields.entrySource.default('any'),
    allowWithdraw: contestFields.allowWithdraw.default(true),
    votingAudience: contestFields.votingAudience.default('everyone'),
    allowVoteChange: contestFields.allowVoteChange.default(true),
    anonymousEntries: contestFields.anonymousEntries.default(false),
    resultsMode: contestFields.resultsMode.default('auto'),
    prizes: contestFields.prizes.default([]).transform(trimPrizes),
  })
  .refine(datesOk, { message: 'dates_order', path: ['votingEndAt'] });

/** `PATCH /api/admin/contests/[id]` — dowolny podzbiór pól i/lub status. */
export const updateContestBodySchema = z
  .object({
    ...contestFields,
    prizes: contestFields.prizes.transform(trimPrizes),
    status: z.enum(['draft', 'published', 'closed']),
    /** true = ogłoś wyniki (tryb ręczny), false = cofnij do weryfikacji */
    resultsPublished: z.boolean(),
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
    rankingMethod: 'ranking_method', minVotesToWin: 'min_votes_to_win',
    winnersCount: 'winners_count', minEntries: 'min_entries', maxEntries: 'max_entries',
    entrantMinAccountDays: 'entrant_min_account_days',
    voterMinAccountDays: 'voter_min_account_days', entrySource: 'entry_source',
    allowWithdraw: 'allow_withdraw', votingAudience: 'voting_audience',
    allowVoteChange: 'allow_vote_change', anonymousEntries: 'anonymous_entries',
    resultsMode: 'results_mode', prizes: 'prizes',
  };
  const out: Record<string, unknown> = {};
  for (const [k, col] of Object.entries(map)) {
    const val = (v as Record<string, unknown>)[k];
    if (val === undefined) continue;
    out[col] = k.endsWith('At') && typeof val === 'string' ? new Date(val).toISOString() : val;
  }
  const rp = (v as { resultsPublished?: boolean }).resultsPublished;
  if (rp !== undefined) out.results_published_at = rp ? new Date().toISOString() : null;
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
      .refine(isSafeImageDataUrl, 'unsupported image payload')
      .optional(),
  })
  .refine((v) => !!v.galleryItemId !== !!v.imageData, 'exactly_one_image');

/** `PATCH /api/admin/contests/entries/[id]` — moderacja zgłoszenia. */
export const moderateEntryBodySchema = z
  .object({
    disqualified: z.boolean(),
    reason: z.string().trim().max(300),
    award: z.string().trim().max(60),
  })
  .partial()
  .refine((v) => v.disqualified !== undefined || v.award !== undefined, 'empty');

/** `POST /api/contests/entries/[id]/vote`. */
export const voteBodySchema = z.object({ stars: z.number().int().min(1).max(5) });
