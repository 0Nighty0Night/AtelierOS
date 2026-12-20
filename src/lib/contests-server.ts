import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  contestPhase,
  rankEntries,
  scoresVisible,
  type AdminContest,
  type ContestAuthor,
  type ContestDetail,
  type ContestEntry,
  type ContestStatus,
  type ContestSummary,
  type ScoreRow,
} from '@/lib/contests';

/**
 * Serwerowa część konkursów. Tabele z 0046 są dostępne tylko przez
 * service_role, więc KAŻDY odczyt idzie tędy, a szkice odfiltrowujemy tu.
 */

export const CONTEST_COLUMNS =
  'id, slug, title, topic, tagline, description, rules, prize, cover_image, status, ' +
  'show_on_landing, hide_scores, starts_at, submissions_end_at, voting_end_at, ' +
  'published_at, created_at, updated_at';

export interface ContestRow {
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
  hide_scores: boolean;
  starts_at: string;
  submissions_end_at: string;
  voting_end_at: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Zalogowany użytkownik albo null (strony konkursu są też dla gości). */
export async function optionalUserId(): Promise<string | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

export async function isAdminUser(db: SupabaseClient, userId: string | null) {
  if (!userId) return false;
  const { data } = await db.from('profiles').select('is_admin').eq('id', userId).maybeSingle();
  return !!data?.is_admin;
}

export function toSummary(row: ContestRow, entryCount: number, now = new Date()): ContestSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    topic: row.topic,
    tagline: row.tagline,
    prize: row.prize,
    cover_image: row.cover_image,
    status: row.status,
    phase: contestPhase(row, now),
    starts_at: row.starts_at,
    submissions_end_at: row.submissions_end_at,
    voting_end_at: row.voting_end_at,
    entry_count: entryCount,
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
  };
}

export function toAdmin(row: ContestRow, entryCount: number): AdminContest {
  return {
    ...toDetail(row, entryCount, true),
    show_on_landing: row.show_on_landing,
    published_at: row.published_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Konkurs po slugu; szkic widzi wyłącznie admin. */
export async function loadContest(db: SupabaseClient, slug: string, isAdmin: boolean) {
  const { data } = await db.from('contests').select(CONTEST_COLUMNS).eq('slug', slug).maybeSingle();
  const row = data as ContestRow | null;
  if (!row || (row.status === 'draft' && !isAdmin)) return null;
  return row;
}

export async function entryCounts(db: SupabaseClient, ids: string[]) {
  const out = new Map<string, number>();
  await Promise.all(
    ids.map(async (id) => {
      const { count } = await db
        .from('contest_entries')
        .select('id', { count: 'exact', head: true })
        .eq('contest_id', id);
      out.set(id, count ?? 0);
    })
  );
  return out;
}

interface ScoreViewRow extends ScoreRow {
  user_id: string;
  avg_stars: number | string | null;
}

/**
 * Wszystkie zgłoszenia konkursu z wynikami, bez prac zbanowanych autorów,
 * z policzonym miejscem. Lekkie (bez obrazów) — obrazy dociąga `hydrate`.
 */
export async function rankedScores(db: SupabaseClient, contestId: string) {
  const { data } = await db
    .from('contest_entry_scores')
    .select('entry_id, user_id, vote_count, avg_stars, score, created_at')
    .eq('contest_id', contestId);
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
  return { rows, ranks: rankEntries(rows) };
}

/** Pełne karty dla wybranych id (kolejność zachowana). */
export async function hydrateEntries(
  db: SupabaseClient,
  ids: string[],
  scores: Map<string, ScoreViewRow>,
  ranks: Map<string, number>,
  viewerId: string | null,
  showScores: boolean
): Promise<ContestEntry[]> {
  if (ids.length === 0) return [];
  const [entries, mine] = await Promise.all([
    db.from('contest_entries').select('id, user_id, title, note, image_data, created_at').in('id', ids),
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

  return ids.flatMap((id) => {
    const r = byId.get(id);
    if (!r) return [];
    const s = scores.get(id);
    return [
      {
        id,
        title: r.title as string,
        note: r.note as string,
        image: r.image_data as string,
        created_at: r.created_at as string,
        author: authors.get(r.user_id as string) ?? {
          id: r.user_id as string,
          display_name: null,
          avatar_url: null,
        },
        vote_count: showScores ? (s?.vote_count ?? 0) : null,
        avg_stars: showScores && s?.avg_stars != null ? Number(s.avg_stars) : null,
        score: showScores && s ? Number(s.score) : null,
        rank: showScores ? (ranks.get(id) ?? null) : null,
        is_mine: !!viewerId && r.user_id === viewerId,
        my_stars: myStars.get(id) ?? null,
      },
    ];
  });
}

/** Top N (podium). Pusta lista, gdy oceny są ukryte albo nikt jeszcze nie głosował. */
export async function topEntries(
  db: SupabaseClient,
  contestId: string,
  viewerId: string | null,
  showScores: boolean,
  n = 3
) {
  if (!showScores) return [];
  const { rows, ranks } = await rankedScores(db, contestId);
  const ids = rows
    .filter((r) => r.vote_count > 0)
    .sort((a, b) => (ranks.get(a.entry_id) ?? 0) - (ranks.get(b.entry_id) ?? 0))
    .slice(0, n)
    .map((r) => r.entry_id);
  const byId = new Map(rows.map((r) => [r.entry_id, r]));
  return hydrateEntries(db, ids, byId, ranks, viewerId, true);
}
