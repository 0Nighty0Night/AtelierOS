'use client';

import type {
  AdminContest,
  ContestDetail,
  ContestEntry,
  ContestSummary,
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
    return { ok: false, error: e instanceof Error ? e.message : 'Błąd sieci' };
  }
}

/* Publiczne ---------------------------------------------------------------- */

export type ContestListItem = ContestSummary & { winners: ContestEntry[] };

export interface ContestViewer {
  loggedIn: boolean;
  isAdmin: boolean;
  myEntryId: string | null;
  canSubmit: boolean;
  canVote: boolean;
}

export const loadContests = () => call<{ contests: ContestListItem[] }>('/api/contests');

export const loadFeaturedContest = () =>
  call<{ contest: ContestSummary | null; top3: ContestEntry[] }>('/api/contests?featured=1');

export const loadContest = (slug: string) =>
  call<{ contest: ContestDetail; top3: ContestEntry[]; viewer: ContestViewer }>(
    `/api/contests/${encodeURIComponent(slug)}`
  );

export const loadContestEntries = (slug: string, sort: 'top' | 'new' = 'new', offset = 0, limit = 24) =>
  call<{ entries: ContestEntry[]; sort: 'top' | 'new'; total: number; nextOffset: number | null }>(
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
}

export const adminLoadContests = () =>
  call<{ contests: AdminContest[]; missing: boolean }>('/api/admin/contests');

export const adminCreateContest = (form: ContestForm) =>
  call<{ id: string; slug: string }>('/api/admin/contests', 'POST', form);

export const adminUpdateContest = (
  id: string,
  patch: Partial<ContestForm> & { status?: 'draft' | 'published' | 'closed' }
) => call<{ contest: AdminContest }>(`/api/admin/contests/${id}`, 'PATCH', patch);

export const adminDeleteContest = (id: string) => call(`/api/admin/contests/${id}`, 'DELETE');
