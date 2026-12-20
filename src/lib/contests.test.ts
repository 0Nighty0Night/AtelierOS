import { describe, expect, it } from 'vitest';
import {
  contestColumns,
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
    const img = 'data:image/png;base64,AAAA';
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
