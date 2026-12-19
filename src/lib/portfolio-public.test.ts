import { describe, expect, it } from 'vitest';
import { safeHandle, safeWebsite } from './portfolio-public';

describe('portfolio', () => {
  it('przepuszcza tylko http(s)', () => {
    expect(safeWebsite('https://a.pl/x')).toBe('https://a.pl/x');
    expect(safeWebsite('javascript:alert(1)')).toBeNull();
    expect(safeWebsite('nie url')).toBeNull();
    expect(safeWebsite(null)).toBeNull();
  });
  it('czyści uchwyty', () => {
    expect(safeHandle('@jan.k')).toBe('jan.k');
    expect(safeHandle('a/b?c')).toBeNull();
    expect(safeHandle('')).toBeNull();
  });
});
