import { describe, expect, it } from 'vitest';
import { filterByName, queryFromSearch, searchFromQuery } from './gallery-filter';

describe('gallery-filter', () => {
  const items = [{ name: 'Studium dłoni' }, { name: null }, { name: 'Portret' }];
  it('filtruje bez względu na wielkość liter i znosi null', () => {
    expect(filterByName(items, ' DŁONI ')).toEqual([{ name: 'Studium dłoni' }]);
    expect(filterByName(items, '')).toHaveLength(3);
  });
  it('round-trip: zapytanie → URL → zapytanie', () => {
    for (const q of ['portret', 'ręka & noga', '']) {
      expect(queryFromSearch(searchFromQuery(q))).toBe(q);
    }
  });
});
