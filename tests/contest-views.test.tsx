import { test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Exhibition from '@/app/contests/[slug]/exhibition';
import { ContestBanner } from '@/components/contest-banner';
import * as api from '@/lib/contests-client';
import { DEFAULT_RULES } from '@/lib/contests';

vi.mock('@/lib/i18n/context', () => ({
  useI18n: () => ({ language: 'pl', t: (key: string) => key }),
}));
vi.mock('@/lib/contests-client', () => ({
  loadContest: vi.fn(),
  loadContestEntries: vi.fn(),
  loadFeaturedContest: vi.fn(),
  voteContestEntry: vi.fn(),
}));
const c = {
  id: 'a',
  slug: 'ink',
  title: 'Ink',
  status: 'published',
  topic: 'Wave',
  tagline: '',
  prize: '',
  cover_image: null,
  description: '',
  rules: '',
  phase: 'open',
  entry_count: 1,
  starts_at: '2026-01-01',
  submissions_end_at: '2026-02-01',
  voting_end_at: '2026-03-01',
  hide_scores: false,
  scores_visible: true,
  winners_count: 3,
  prizes: [] as string[],
  results_state: 'live',
  settings: DEFAULT_RULES,
} as const;
const entry = {
  id: 'b',
  title: 'Sun',
  note: '',
  author: { id: 'u', display_name: 'Artist', avatar_url: null },
  vote_count: 3,
  avg_stars: 4,
  score: 4,
  rank: 1,
  eligible: true,
  votes_needed: 0,
  is_winner: false,
  award: null,
  anonymous: false,
  disqualified: false,
  disqualified_reason: null,
  is_mine: false,
  my_stars: null,
  image: '/sun.jpg',
  created_at: c.starts_at,
};
function show(mine: boolean, visible: boolean) {
  vi.mocked(api.loadContest).mockResolvedValue({
    ok: true,
    data: {
      contest: { ...c, scores_visible: visible, hide_scores: !visible },
      viewer: {
        loggedIn: true,
        isAdmin: false,
        myEntryId: mine ? 'b' : null,
        myEntryDisqualified: false,
        myStanding: null,
        canSubmit: !mine,
        canVote: true,
        canWithdraw: mine,
        submitBlock: mine ? 'already_entered' : null,
        voteBlock: null,
      },
      top3: visible ? [entry] : [],
    },
  });
  vi.mocked(api.loadContestEntries).mockResolvedValue({
    ok: true,
    data: {
      sort: 'new',
      entries: [
        {
          ...entry,
          is_mine: mine,
          avg_stars: visible ? 4 : null,
          vote_count: visible ? 3 : null,
        },
      ],
      total: 1,
      nextOffset: null,
    },
  });
  render(<Exhibition slug="ink" />);
}
test('no home link before publication', async () => {
  vi.mocked(api.loadFeaturedContest).mockResolvedValue({
    ok: true,
    data: { contest: null, top3: [] },
  });
  const { container } = render(<ContestBanner />);
  await waitFor(() => expect(api.loadFeaturedContest).toHaveBeenCalled());
  expect(container.childElementCount).toBe(0);
});
test('own entry has no voting or upload control', async () => {
  show(true, true);
  await screen.findByText('Top 3');
  expect(screen.queryByText('Zgłoś pracę', { exact: false })).toBeNull();
  expect(screen.queryByRole('button', { name: '5/5' })).toBeNull();
});
test('blind votes keep podium hidden', async () => {
  vi.mocked(api.voteContestEntry).mockResolvedValue({
    ok: true,
    data: { stars: 5 },
  });
  show(false, false);
  fireEvent.click(await screen.findByRole('button', { name: '5/5' }));
  await screen.findByText('Zapisano ocenę.');
  expect(api.voteContestEntry).toHaveBeenCalledWith('b', 5);
  expect(screen.queryByText('Top 3')).toBeNull();
});
