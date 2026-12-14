import { describe, expect, it } from 'vitest';
import { GUIDE } from './guide';
import { visibleIn, type WorkspaceMode } from './workspace';

describe('guide', () => {
  for (const mode of ['mentor', 'community'] as WorkspaceMode[]) {
    it(`${mode}: wpisy mają PL i EN oraz prowadzą tylko do tras dostępnych w tym wariancie`, () => {
      for (const entry of GUIDE[mode].entries) {
        expect(entry.title.pl && entry.title.en && entry.body.pl && entry.body.en).toBeTruthy();
        expect(visibleIn(entry.href, mode) || entry.href === '/artist-card').toBe(true);
      }
    });
  }
});
