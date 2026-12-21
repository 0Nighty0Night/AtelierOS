'use client';

import type {
  AdminContest,
  ContestDetail,
  ContestEntry,
  ContestSummary,
  EntrySource,
  RankingMethod,
  ResultsMode,
  ResultsState,
  VotingAudience,
} from '@/lib/contests';

/**
 * Wywołania API konkursów z przeglądarki. Każda akcja zwraca
 * `{ ok, error?, data? }`, żeby widoki pokazywały komunikat z serwera.
 */

export interface ContestResult<T = unknown> {
  ok: boolean;
  error?: string;
  code?: string;
  data?: T;
}

async function call<T>(url: string, method = 'GET', body?: unknown): Promise<ContestResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : `HTTP ${res.status}`,
        code: typeof data?.code === 'string' ? data.code : undefined,
      };
    }
    return { ok: true, data: data as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}

/* Publiczne ---------------------------------------------------------------- */

export type ContestListItem = ContestSummary & { winners: ContestEntry[] };

export interface ContestViewer {
  loggedIn: boolean;
  isAdmin: boolean;
  myEntryId: string | null;
  /** moja praca została zdyskwalifikowana (powód w karcie pracy) */
  myEntryDisqualified: boolean;
  /** miejsce mojej pracy albo ile ocen brakuje do progu (null przy ukrytych ocenach) */
  myStanding: { rank: number | null; votes_needed: number } | null;
  canSubmit: boolean;
  canVote: boolean;
  canWithdraw: boolean;
  /** dlaczego nie mogę wysłać pracy: login | phase | already_entered | account_too_new | contest_full */
  submitBlock: string | null;
  /** dlaczego nie mogę głosować: login | phase | account_too_new | entrants_only */
  voteBlock: string | null;
}

export type EntrySort = 'top' | 'new' | 'random';

export const loadContests = () => call<{ contests: ContestListItem[] }>('/api/contests');

export const loadFeaturedContest = () =>
  call<{ contest: ContestSummary | null; top3: ContestEntry[] }>('/api/contests?featured=1');

export const loadContest = (slug: string) =>
  call<{ contest: ContestDetail; top3: ContestEntry[]; viewer: ContestViewer }>(
    `/api/contests/${encodeURIComponent(slug)}`
  );

export const loadContestEntries = (slug: string, sort: EntrySort = 'new', offset = 0, limit = 24) =>
  call<{ entries: ContestEntry[]; sort: EntrySort; total: number; nextOffset: number | null }>(
    `/api/contests/${encodeURIComponent(slug)}/entries?${new URLSearchParams({
      sort,
      offset: String(offset),
      limit: String(limit),
    })}`
  );

export const submitContestEntry = (
  slug: string,
  body: { title?: string; note?: string } & ({ galleryItemId: string } | { imageData: string })
) => call<{ id: string }>(`/api/contests/${encodeURIComponent(slug)}/entries`, 'POST', body);

export const withdrawContestEntry = (entryId: string) =>
  call(`/api/contests/entries/${entryId}`, 'DELETE');

export const voteContestEntry = (entryId: string, stars: number) =>
  call<{ stars: number }>(`/api/contests/entries/${entryId}/vote`, 'POST', { stars });

export const unvoteContestEntry = (entryId: string) =>
  call(`/api/contests/entries/${entryId}/vote`, 'DELETE');

/* Admin -------------------------------------------------------------------- */

export interface ContestForm {
  slug?: string;
  title: string;
  topic: string;
  tagline: string;
  description: string;
  rules: string;
  prize: string;
  coverImage: string | null;
  showOnLanding: boolean;
  hideScores: boolean;
  startsAt: string;
  submissionsEndAt: string;
  votingEndAt: string;
  rankingMethod: RankingMethod;
  minVotesToWin: number;
  winnersCount: number;
  minEntries: number;
  maxEntries: number | null;
  entrantMinAccountDays: number;
  voterMinAccountDays: number;
  entrySource: EntrySource;
  allowWithdraw: boolean;
  votingAudience: VotingAudience;
  allowVoteChange: boolean;
  anonymousEntries: boolean;
  resultsMode: ResultsMode;
  prizes: string[];
}

export const adminLoadContests = () =>
  call<{ contests: AdminContest[]; missing: boolean }>('/api/admin/contests');

export const adminCreateContest = (form: ContestForm) =>
  call<{ id: string; slug: string }>('/api/admin/contests', 'POST', form);

export const adminUpdateContest = (
  id: string,
  patch: Partial<ContestForm> & {
    status?: 'draft' | 'published' | 'closed';
    /** tryb ręczny: true = ogłoś wyniki, false = cofnij do weryfikacji */
    resultsPublished?: boolean;
  }
) => call<{ contest: AdminContest }>(`/api/admin/contests/${id}`, 'PATCH', patch);

export const adminLoadContestEntries = (id: string, offset = 0, limit = 24) =>
  call<{
    entries: ContestEntry[];
    state: ResultsState;
    total: number;
    valid: number;
    eligible: number;
    nextOffset: number | null;
  }>(`/api/admin/contests/${id}/entries?offset=${offset}&limit=${limit}`);

export const adminModerateEntry = (
  id: string,
  body: { disqualified?: boolean; reason?: string; award?: string }
) => call(`/api/admin/contests/entries/${id}`, 'PATCH', body);

export const adminDeleteContest = (id: string) => call(`/api/admin/contests/${id}`, 'DELETE');
