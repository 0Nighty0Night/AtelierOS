/** Szukanie w galerii (#38, wersja podstawowa: po nazwie pracy) ze stanem w URL. */
export function filterByName<T extends { name: string | null }>(items: T[], query: string): T[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return items;
  return items.filter((i) => (i.name ?? '').toLocaleLowerCase().includes(q));
}

export function queryFromSearch(search: string): string {
  return new URLSearchParams(search).get('q') ?? '';
}

export function searchFromQuery(query: string): string {
  const q = query.trim();
  return q ? `?${new URLSearchParams({ q }).toString()}` : '';
}
