import { describe, expect, it } from 'vitest';
import {
  computeStandings,
  contestColumns,
  entryScore,
  resultsState,
  contestPhase,
  createContestBodySchema,
  createEntryBodySchema,
  rankEntries,
  scoresVisible,
  slugify,
  updateContestBodySchema,
  voteBodySchema,
} from './contests';

const dates = {
  starts_at: '2026-12-01T00:00:00Z',
  submissions_end_at: '2026-12-10T00:00:00Z',
  voting_end_at: '2026-12-15T00:00:00Z',
};
const at = (iso: string) => new Date(iso);

describe('contestPhase', () => {
  it('szkic zawsze jest szkicem', () => {
    expect(contestPhase({ ...dates, status: 'draft' }, at('2026-12-05T00:00:00Z'))).toBe('draft');
  });
  it('fazy opublikowanego konkursu idą po datach', () => {
    const c = { ...dates, status: 'published' as const };
    expect(contestPhase(c, at('2026-11-30T00:00:00Z'))).toBe('upcoming');
    expect(contestPhase(c, at('2026-12-05T00:00:00Z'))).toBe('open');
    expect(contestPhase(c, at('2026-12-10T00:00:00Z'))).toBe('voting');
    expect(contestPhase(c, at('2026-12-15T00:00:00Z'))).toBe('finished');
  });
  it('zamknięty przez admina kończy się od razu', () => {
    expect(contestPhase({ ...dates, status: 'closed' }, at('2026-12-05T00:00:00Z'))).toBe('finished');
  });
});

describe('scoresVisible', () => {
  it('ukryte oceny widać dopiero po końcu albo adminowi', () => {
    expect(scoresVisible({ hide_scores: true }, 'open')).toBe(false);
    expect(scoresVisible({ hide_scores: true }, 'finished')).toBe(true);
    expect(scoresVisible({ hide_scores: true }, 'voting', true)).toBe(true);
    expect(scoresVisible({ hide_scores: false }, 'open')).toBe(true);
  });
});

describe('rankEntries', () => {
  it('wynik, potem liczba głosów, potem kto pierwszy', () => {
    const ranks = rankEntries([
      { entry_id: 'a', score: '3.5', vote_count: 2, created_at: '2026-12-02T00:00:00Z' },
      { entry_id: 'b', score: 4.2, vote_count: 9, created_at: '2026-12-03T00:00:00Z' },
      { entry_id: 'c', score: 3.5, vote_count: 5, created_at: '2026-12-04T00:00:00Z' },
      { entry_id: 'd', score: 3.5, vote_count: 5, created_at: '2026-12-01T00:00:00Z' },
    ]);
    expect([...ranks.entries()]).toEqual([['b', 1], ['d', 2], ['c', 3], ['a', 4]]);
  });
});

describe('slugify', () => {
  it('polskie znaki i interpunkcja', () => {
    expect(slugify('Smoki i Ogień: Zimowa Łuna!')).toBe('smoki-i-ogien-zimowa-luna');
  });
  it('za krótki → null', () => {
    expect(slugify('!!')).toBeNull();
  });
});

describe('schematy', () => {
  const base = {
    title: 'Zimowy konkurs',
    startsAt: dates.starts_at,
    submissionsEndAt: dates.submissions_end_at,
    votingEndAt: dates.voting_end_at,
  };
  it('kreator przyjmuje minimum i uzupełnia domyślne', () => {
    const r = createContestBodySchema.parse(base);
    expect(r.showOnLanding).toBe(true);
    expect(r.hideScores).toBe(false);
    expect(r.coverImage).toBeNull();
  });
  it('odrzuca złą kolejność dat', () => {
    const r = createContestBodySchema.safeParse({ ...base, votingEndAt: '2026-12-09T00:00:00Z' });
    expect(r.success).toBe(false);
  });
  it('odrzuca okładkę, która nie jest obrazem', () => {
    expect(createContestBodySchema.safeParse({ ...base, coverImage: 'data:text/html;base64,AA' }).success).toBe(false);
  });
  it('edycja wymaga przynajmniej jednego pola', () => {
    expect(updateContestBodySchema.safeParse({}).success).toBe(false);
    expect(updateContestBodySchema.safeParse({ status: 'published' }).success).toBe(true);
  });
  it('pola formularza → kolumny', () => {
    expect(contestColumns({ hideScores: true, startsAt: '2026-12-01T10:00:00+01:00', status: 'closed' })).toEqual({
      hide_scores: true,
      starts_at: '2026-12-01T09:00:00.000Z',
      status: 'closed',
    });
  });
  it('zgłoszenie: dokładnie jedno źródło obrazu', () => {
    const img = 'data:image/png;base64,iVBORw0KGgo=';
    const gid = '7f0c2a52-6a7e-4c41-9a43-2f1f1b0d8a11';
    expect(createEntryBodySchema.safeParse({ imageData: img }).success).toBe(true);
    expect(createEntryBodySchema.safeParse({ galleryItemId: gid }).success).toBe(true);
    expect(createEntryBodySchema.safeParse({}).success).toBe(false);
    expect(createEntryBodySchema.safeParse({ imageData: img, galleryItemId: gid }).success).toBe(false);
  });
  it('głos 1–5', () => {
    expect(voteBodySchema.safeParse({ stars: 5 }).success).toBe(true);
    expect(voteBodySchema.safeParse({ stars: 6 }).success).toBe(false);
    expect(voteBodySchema.safeParse({ stars: 2.5 }).success).toBe(false);
  });
});

describe('contest rules (0047)', () => {
  const row = (id: string, votes: number, sum: number, created = '2026-12-02T00:00:00Z', disqualified = false) => ({
    entry_id: id,
    vote_count: votes,
    score: 0,
    sum_stars: sum,
    created_at: created,
    disqualified,
  });

  it('entryScore: weighted pulls few ratings towards 3★, average and total are plain', () => {
    const one = row('a', 1, 5);
    expect(entryScore(one, 'weighted')).toBe(3.5);
    expect(entryScore(one, 'average')).toBe(5);
    expect(entryScore(one, 'total')).toBe(5);
    expect(entryScore(row('z', 0, 0), 'average')).toBe(0);
  });

  it('computeStandings: a single 10★-style vote cannot beat many good ratings', () => {
    const st = computeStandings(
      [row('lucky', 1, 5), row('solid', 20, 92), row('few', 2, 10)],
      { ranking_method: 'average', min_votes_to_win: 3 }
    );
    expect(st.get('solid')).toMatchObject({ rank: 1, eligible: true, votes_needed: 0 });
    expect(st.get('lucky')).toMatchObject({ rank: null, eligible: false, votes_needed: 2 });
    expect(st.get('few')).toMatchObject({ rank: null, votes_needed: 1 });
  });

  it('computeStandings: threshold is at least 1, disqualified get no place, ties go to more votes then earlier entry', () => {
    const st = computeStandings(
      [
        row('none', 0, 0),
        row('dq', 10, 50, undefined, true),
        row('late', 4, 16, '2026-12-05T00:00:00Z'),
        row('early', 4, 16, '2026-12-03T00:00:00Z'),
        row('more', 8, 32),
      ],
      { ranking_method: 'average', min_votes_to_win: 0 }
    );
    expect(st.get('none')?.rank).toBeNull();
    expect(st.get('dq')).toMatchObject({ rank: null, eligible: false, votes_needed: 0 });
    expect(st.get('more')?.rank).toBe(1);
    expect(st.get('early')?.rank).toBe(2);
    expect(st.get('late')?.rank).toBe(3);
  });

  it('resultsState: hidden/live during, pending until announced in manual mode, void below minimum entries', () => {
    expect(resultsState({ hide_scores: true }, 'voting', 5)).toBe('hidden');
    expect(resultsState({ hide_scores: false }, 'open', 5)).toBe('live');
    const manual = { hide_scores: false, results_mode: 'manual' as const, results_published_at: null };
    expect(resultsState(manual, 'finished', 5)).toBe('pending');
    expect(resultsState({ ...manual, results_published_at: '2026-12-16T00:00:00Z' }, 'finished', 5)).toBe('final');
    expect(resultsState({ hide_scores: false, min_entries: 10 }, 'finished', 9)).toBe('void');
    expect(resultsState({ hide_scores: false, min_entries: 10 }, 'finished', 10)).toBe('final');
  });

  it('scoresVisible: manual results stay hidden for the public, admin always sees', () => {
    const manual = { hide_scores: false, results_mode: 'manual' as const, results_published_at: null };
    expect(scoresVisible(manual, 'finished')).toBe(false);
    expect(scoresVisible(manual, 'finished', true)).toBe(true);
    expect(scoresVisible({ ...manual, results_published_at: '2026-12-16T00:00:00Z' }, 'finished')).toBe(true);
  });

  it('create schema fills rule defaults and trims trailing empty prizes', () => {
    const base = { title: 'Zima', submissionsEndAt: dates.submissions_end_at, votingEndAt: dates.voting_end_at };
    const v = createContestBodySchema.parse({ ...base, prizes: ['Plakat', '', ''] });
    expect(v).toMatchObject({
      rankingMethod: 'weighted',
      minVotesToWin: 3,
      winnersCount: 3,
      maxEntries: null,
      votingAudience: 'everyone',
      resultsMode: 'auto',
      prizes: ['Plakat'],
    });
    expect(createContestBodySchema.safeParse({ ...base, winnersCount: 11 }).success).toBe(false);
    expect(createContestBodySchema.safeParse({ ...base, maxEntries: 0 }).success).toBe(false);
  });

  it('contestColumns maps rules and resultsPublished', () => {
    const cols = contestColumns(
      updateContestBodySchema.parse({ minVotesToWin: 5, anonymousEntries: true, maxEntries: null, resultsPublished: true })
    );
    expect(cols).toMatchObject({ min_votes_to_win: 5, anonymous_entries: true, max_entries: null });
    expect(typeof cols.results_published_at).toBe('string');
    expect(contestColumns({ resultsPublished: false }).results_published_at).toBeNull();
  });
});
