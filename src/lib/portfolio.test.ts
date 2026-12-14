import { describe, expect, it } from 'vitest';
import { paginate } from './portfolio';

describe('paginate', () => {
  it('dzieli na strony i zachowuje kolejność', () => {
    expect(paginate([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it('puste wejście → brak stron; zły rozmiar → po 1', () => {
    expect(paginate([], 4)).toEqual([]);
    expect(paginate([1, 2], 0)).toEqual([[1], [2]]);
  });
});
