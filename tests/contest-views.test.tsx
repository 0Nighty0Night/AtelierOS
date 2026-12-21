import { test, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Exhibition from '@/app/contests/[slug]/exhibition';
import { ContestBanner } from '@/components/contest-banner';
import * as api from '@/lib/contests-client';
import {
  type ContestDetail,
  type ContestEntry,
  DEFAULT_RULES,
} from '@/lib/contests';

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
function show(
  mine: boolean,
  visible: boolean,
  contest: Partial<ContestDetail> = {},
  work: Partial<ContestEntry> = {}
) {
  vi.mocked(api.loadContest).mockResolvedValue({
    ok: true,
    data: {
      contest: {
        ...c,
        scores_visible: visible,
        hide_scores: !visible,
        results_state: visible ? 'live' : 'hidden',
        ...contest,
      },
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
      top3: visible && work.eligible !== false ? [entry] : [],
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
          ...work,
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

test('a single perfect rating stays outside the podium', async () => {
  show(
    false,
    true,
    {},
    {
      rank: null,
      eligible: false,
      avg_stars: 5,
      vote_count: 1,
      votes_needed: 2,
    }
  );
  await screen.findByText(/Brakujące oceny do progu · 2/);
  expect(screen.queryByText('Top 3')).toBeNull();
  expect(api.loadContestEntries).toHaveBeenCalledWith('ink', 'random', 0, 12);
});
test('pending results hide standings and author even with preview data', async () => {
  show(
    false,
    false,
    { results_state: 'pending' },
    { anonymous: true, votes_needed: 2 }
  );
  await screen.findByText(/Czekamy na ogłoszenie/);
  expect(screen.queryByText('Artist')).toBeNull();
  expect(screen.queryByText(/Brakujące oceny/)).toBeNull();
});
test('gallery only and final vote lock prevent invalid actions', async () => {
  show(
    false,
    true,
    {
      settings: {
        ...DEFAULT_RULES,
        entry_source: 'gallery',
        allow_vote_change: false,
      },
    },
    { my_stars: 4 }
  );
  fireEvent.click(await screen.findByText(/Zgłoś pracę/));
  expect(screen.getByText('Wybierz z galerii')).toBeTruthy();
  expect(document.querySelector('input[type=file]')).toBeNull();
  expect(screen.getByRole('button', { name: '5/5' }).matches(':disabled')).toBe(
    true
  );
  expect(screen.queryByText('Cofnij głos')).toBeNull();
});
test('final standings show prizes beyond third place', async () => {
  show(
    false,
    true,
    {
      results_state: 'final',
      phase: 'finished',
      winners_count: 4,
      prizes: ['', '', '', 'Poster'],
    },
    { rank: 4, is_winner: true }
  );
  await screen.findByText(/Wyniki końcowe/);
  expect(screen.getByText(/Miejsce 4 · Poster/)).toBeTruthy();
  expect(api.loadContestEntries).toHaveBeenCalledWith('ink', 'top', 0, 12);
});
test('void contest has no podium', async () => {
  show(false, true, { results_state: 'void', phase: 'finished' });
  await screen.findByText(/Za mało ważnych zgłoszeń/);
  expect(screen.queryByText('Top 3')).toBeNull();
});
