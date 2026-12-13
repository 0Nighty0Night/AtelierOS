import { describe, expect, it } from 'vitest';
import {
  createCommunityWorkBodySchema,
  rateCommunityWorkBodySchema,
} from '@/lib/schemas';

const ok = { anatomy: 1, pose: 10, line: 5, color: 5, light: 5, detail: 5 };

describe('rateCommunityWorkBodySchema', () => {
  it('przyjmuje 6 liczb całkowitych 1–10 i pustą krytykę jako null', () => {
    const r = rateCommunityWorkBodySchema.parse({ ...ok, strengths: '  ' });
    expect(r.strengths).toBeNull();
    expect(r.toConsider).toBeNull();
  });

  it('odrzuca 0, 11, ułamki i brakujący wymiar', () => {
    for (const bad of [{ ...ok, anatomy: 0 }, { ...ok, pose: 11 }, { ...ok, line: 5.5 }, { ...ok, detail: undefined }]) {
      expect(rateCommunityWorkBodySchema.safeParse(bad).success).toBe(false);
    }
  });

  it('krytyka ponad 500 znaków nie przejdzie', () => {
    expect(rateCommunityWorkBodySchema.safeParse({ ...ok, strengths: 'x'.repeat(501) }).success).toBe(false);
  });
});

describe('createCommunityWorkBodySchema', () => {
  it('wymaga uuid zdjęcia i domyślnie otwiera pracę', () => {
    const r = createCommunityWorkBodySchema.parse({ galleryItemId: '7d1f2c3a-1b2c-4d5e-8f90-123456789abc' });
    expect(r).toMatchObject({ caption: '', medium: null, open: true });
    expect(createCommunityWorkBodySchema.safeParse({ galleryItemId: 'nope' }).success).toBe(false);
  });
});
