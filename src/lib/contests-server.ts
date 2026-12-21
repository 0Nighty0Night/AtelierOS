import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  compareStandings,
  computeStandings,
  contestPhase,
  resultsState,
  scoresVisible,
  type AdminContest,
  type ContestAuthor,
  type ContestDetail,
  type ContestEntry,
  type ContestRules,
  type ContestStatus,
  type ContestSummary,
  type ScoreRow,
  type Standing,
} from '@/lib/contests';

/**
 * Serwerowa część konkursów. Tabele z 0046 są dostępne tylko przez
 * service_role, więc KAŻDY odczyt idzie tędy, a szkice odfiltrowujemy tu.
 */

export const CONTEST_COLUMNS =
  'id, slug, title, topic, tagline, description, rules, prize, cover_image, status, ' +
  'show_on_landing, hide_scores, starts_at, submissions_end_at, voting_end_at, ' +
  'published_at, created_at, updated_at, ' +
  // 0047
  'ranking_method, min_votes_to_win, winners_count, min_entries, max_entries, ' +
  'entrant_min_account_days, voter_min_account_days, entry_source, allow_withdraw, ' +
  'voting_audience, allow_vote_change, anonymous_entries, results_mode, ' +
  'results_published_at, prizes';

export interface ContestRow extends ContestRules {
  id: string;
  slug: string;
  title: string;
  topic: string;
  tagline: string;
  description: string;
  rules: string;
  prize: string;
  cover_image: string | null;
  status: ContestStatus;
  show_on_landing: boolean;
  starts_at: string;
  submissions_end_at: string;
  voting_end_at: string;
  results_published_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Zalogowany użytkownik albo null (strony konkursu są też dla gości). */
export async function optionalUserId(): Promise<string | null> {
  return (await optionalAuthUser())?.id ?? null;
}

/**
 * Verified auth user (id + account creation time from `auth.users`).
 * `profiles.created_at` must not be used for account-age limits: clients
 * could historically write it through PostgREST.
 */
async function optionalAuthUser(): Promise<{ id: string; createdAt: string | null } | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ? { id: user.id, createdAt: user.created_at ?? null } : null;
  } catch {
    return null;
  }
}

export async function isAdminUser(db: SupabaseClient, userId: string | null) {
  if (!userId) return false;
  const { data } = await db.from('profiles').select('is_admin').eq('id', userId).maybeSingle();
  return !!data?.is_admin;
}

export interface Viewer {
  id: string | null;
  isAdmin: boolean;
  /** data założenia konta — do progu „wiek konta” */
  joinedAt: string | null;
}

export async function loadViewer(db: SupabaseClient): Promise<Viewer> {
  const authUser = await optionalAuthUser();
  if (!authUser) return { id: null, isAdmin: false, joinedAt: null };
  const { id, createdAt } = authUser;
  const { data } = await db.from('profiles').select('is_admin').eq('id', id).maybeSingle();
  return { id, isAdmin: !!data?.is_admin, joinedAt: createdAt };
}

/** Czy konto jest starsze niż `days` dni (0 = brak progu). */
export function accountOldEnough(joinedAt: string | null, days: number, now = Date.now()) {
  if (days <= 0) return true;
  if (!joinedAt) return false;
  return now - Date.parse(joinedAt) >= days * 86_400_000;
}

export function rulesOf(row: ContestRow): ContestRules {
  return {
    ranking_method: row.ranking_method,
    min_votes_to_win: row.min_votes_to_win,
    winners_count: row.winners_count,
    min_entries: row.min_entries,
    max_entries: row.max_entries,
    entrant_min_account_days: row.entrant_min_account_days,
    voter_min_account_days: row.voter_min_account_days,
    entry_source: row.entry_source,
    allow_withdraw: row.allow_withdraw,
    voting_audience: row.voting_audience,
    allow_vote_change: row.allow_vote_change,
    anonymous_entries: row.anonymous_entries,
    hide_scores: row.hide_scores,
    results_mode: row.results_mode,
    prizes: row.prizes ?? [],
  };
}

export function toSummary(row: ContestRow, entryCount: number, now = new Date()): ContestSummary {
  const phase = contestPhase(row, now);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    topic: row.topic,
    tagline: row.tagline,
    prize: row.prize,
    cover_image: row.cover_image,
    status: row.status,
    phase,
    starts_at: row.starts_at,
    submissions_end_at: row.submissions_end_at,
    voting_end_at: row.voting_end_at,
    entry_count: entryCount,
    winners_count: row.winners_count,
    prizes: row.prizes ?? [],
    results_state: resultsState(row, phase, entryCount),
  };
}

export function toDetail(row: ContestRow, entryCount: number, isAdmin: boolean): ContestDetail {
  const s = toSummary(row, entryCount);
  return {
    ...s,
    description: row.description,
    rules: row.rules,
    hide_scores: row.hide_scores,
    scores_visible: scoresVisible(row, s.phase, isAdmin),
    settings: rulesOf(row),
  };
}

export function toAdmin(row: ContestRow, entryCount: number): AdminContest {
  return {
    ...toDetail(row, entryCount, true),
    show_on_landing: row.show_on_landing,
    results_published_at: row.results_published_at,
    published_at: row.published_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Konkurs po slugu; szkic widzi wyłącznie admin. */
export async function loadContest(db: SupabaseClient, slug: string, isAdmin: boolean) {
  const { data } = await db.from('contests').select(CONTEST_COLUMNS).eq('slug', slug).maybeSingle();
  const row = data as unknown as ContestRow | null;
  if (!row || (row.status === 'draft' && !isAdmin)) return null;
  return row;
}

/** Liczba ważnych (niezdyskwalifikowanych) prac w każdym konkursie. */
export async function entryCounts(db: SupabaseClient, ids: string[]) {
  const out = new Map<string, number>();
  await Promise.all(
    ids.map(async (id) => {
      const { count } = await db
        .from('contest_entries')
        .select('id', { count: 'exact', head: true })
        .eq('contest_id', id)
        .is('disqualified_at', null);
      out.set(id, count ?? 0);
    })
  );
  return out;
}

export interface ScoreViewRow extends ScoreRow {
  user_id: string;
  avg_stars: number | string | null;
}

/**
 * Wszystkie zgłoszenia konkursu z wynikami (bez prac zbanowanych autorów)
 * i tabelą według zasad konkursu. Lekkie — obrazy dociąga `hydrateEntries`.
 */
export async function contestBoard(db: SupabaseClient, row: ContestRow) {
  const { data } = await db
    .from('contest_entry_scores')
    .select('entry_id, user_id, vote_count, avg_stars, score, sum_stars, disqualified, created_at')
    .eq('contest_id', row.id);
  let rows = (data ?? []) as ScoreViewRow[];
  const authorIds = [...new Set(rows.map((r) => r.user_id))];
  if (authorIds.length) {
    const { data: banned } = await db
      .from('profiles')
      .select('id')
      .in('id', authorIds)
      .eq('is_banned', true);
    const out = new Set((banned ?? []).map((b) => b.id as string));
    if (out.size) rows = rows.filter((r) => !out.has(r.user_id));
  }
  const standings = computeStandings(rows, row);
  const validCount = rows.filter((r) => !r.disqualified).length;
  const byId = new Map(rows.map((r) => [r.entry_id, r]));
  const sortTop = () => [...rows].sort((a, b) => compareStandings(a, b, standings));
  return { rows, byId, standings, validCount, sortTop };
}

export interface HydrateOptions {
  viewer: Viewer;
  showScores: boolean;
  /** ukryj autorów (anonimowe prace do końca konkursu) */
  anonymous: boolean;
  winnersCount: number;
  /** czy oznaczać zwycięzców (`is_winner`) */
  markWinners: boolean;
}

/** Pełne karty dla wybranych id (kolejność zachowana). */
export async function hydrateEntries(
  db: SupabaseClient,
  ids: string[],
  scores: Map<string, ScoreViewRow>,
  standings: Map<string, Standing>,
  opts: HydrateOptions
): Promise<ContestEntry[]> {
  if (ids.length === 0) return [];
  const viewerId = opts.viewer.id;
  const [entries, mine] = await Promise.all([
    db
      .from('contest_entries')
      .select('id, user_id, title, note, image_data, created_at, disqualified_at, disqualified_reason, award')
      .in('id', ids),
    viewerId
      ? db.from('contest_votes').select('entry_id, stars').eq('voter_id', viewerId).in('entry_id', ids)
      : Promise.resolve({ data: [] as { entry_id: string; stars: number }[] }),
  ]);
  const rows = entries.data ?? [];
  const { data: profiles } = await db
    .from('profiles')
    .select('id, display_name, avatar_url')
    .in('id', [...new Set(rows.map((r) => r.user_id as string))]);
  const authors = new Map((profiles ?? []).map((p) => [p.id as string, p as ContestAuthor]));
  const myStars = new Map((mine.data ?? []).map((v) => [v.entry_id as string, v.stars as number]));
  const byId = new Map(rows.map((r) => [r.id as string, r]));
  const show = opts.showScores;

  return ids.flatMap((id) => {
    const r = byId.get(id);
    if (!r) return [];
    const s = scores.get(id);
    const st = standings.get(id);
    const own = !!viewerId && r.user_id === viewerId;
    const hideAuthor = opts.anonymous && !own && !opts.viewer.isAdmin;
    const disq = !!r.disqualified_at;
    const seeDisq = own || opts.viewer.isAdmin;
    const rank = show ? (st?.rank ?? null) : null;
    return [
      {
        id,
        title: r.title as string,
        note: r.note as string,
        image: r.image_data as string,
        created_at: r.created_at as string,
        author: hideAuthor
          ? { id: '', display_name: null, avatar_url: null }
          : (authors.get(r.user_id as string) ?? {
              id: r.user_id as string,
              display_name: null,
              avatar_url: null,
            }),
        vote_count: show ? (s?.vote_count ?? 0) : null,
        avg_stars: show && s?.avg_stars != null ? Number(s.avg_stars) : null,
        score: show && st ? st.score : null,
        rank,
        eligible: show ? (st?.eligible ?? false) : null,
        votes_needed: show ? (st?.votes_needed ?? null) : null,
        is_winner: opts.markWinners && rank !== null && rank <= opts.winnersCount,
        award: (r.award as string) || null,
        anonymous: hideAuthor,
        disqualified: seeDisq && disq,
        disqualified_reason: seeDisq && disq ? (r.disqualified_reason as string) || null : null,
        is_mine: own,
        my_stars: myStars.get(id) ?? null,
      },
    ];
  });
}

/** Wspólne opcje widoku dla danego konkursu i widza. */
export function viewOptions(row: ContestRow, viewer: Viewer, validCount: number) {
  const phase = contestPhase(row);
  const showScores = scoresVisible(row, phase, viewer.isAdmin);
  const state = resultsState(row, phase, validCount);
  return {
    phase,
    state,
    hydrate: {
      viewer,
      showScores,
      anonymous: row.anonymous_entries && phase !== 'finished',
      winnersCount: row.winners_count,
      markWinners: state === 'final' || (viewer.isAdmin && state === 'pending'),
    } satisfies HydrateOptions,
  };
}

/**
 * Podium: najlepsze prace spełniające warunki (próg ocen), maks.
 * `min(n, winners_count)`. Pusto, gdy oceny ukryte, wyniki w weryfikacji
 * (poza adminem) albo konkurs się „nie odbył” (za mało prac).
 */
export async function topEntries(db: SupabaseClient, row: ContestRow, viewer: Viewer, n = 3) {
  const board = await contestBoard(db, row);
  const { state, hydrate } = viewOptions(row, viewer, board.validCount);
  if (!hydrate.showScores || state === 'void') return [];
  const ids = board
    .sortTop()
    .filter((r) => board.standings.get(r.entry_id)?.rank != null)
    .slice(0, Math.min(n, row.winners_count))
    .map((r) => r.entry_id);
  return hydrateEntries(db, ids, board.byId, board.standings, hydrate);
}
