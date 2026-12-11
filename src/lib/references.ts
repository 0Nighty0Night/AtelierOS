/**
 * Typy, walidacja i porządkowanie danych dla modułu „Referencje / mood board”
 * (BACKLOG #10).
 *
 * Schemat docelowy (patrz `supabase/migrations/0022_references.sql`):
 *   reference_boards: id, user_id, title, description, created_at
 *   reference_items:  id, board_id, image_url, source_url, note, position, created_at
 *
 * Cała logika, którą da się sprawdzić bez DOM-u i bez Supabase, żyje tutaj —
 * komponenty tras (`src/app/references/**`) są tylko cienką warstwą UI.
 * Dzięki temu walidacja URL-i i porządkowanie pozycji mają test `vitest`.
 */

export interface ReferenceBoard {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  created_at: string;
}

export interface ReferenceItem {
  id: string;
  board_id: string;
  image_url: string;
  source_url: string | null;
  note: string | null;
  position: number;
}

/** Wiersz z PostgREST z zagnieżdżonym `count()` pozycji. */
export interface ReferenceBoardRow extends ReferenceBoard {
  reference_items?: Array<{ count: number }> | null;
}

export interface BoardWithCount extends ReferenceBoard {
  itemCount: number;
}

export const TITLE_MAX_LENGTH = 120;
export const NOTE_MAX_LENGTH = 2000;

/** Krok `position` — ten sam co w backlogu (#8), żeby system był spójny. */
export const ITEM_POSITION_STEP = 100;

// ---------------------------------------------------------------------------
// Walidacja URL
// ---------------------------------------------------------------------------

export type UrlValidationError = 'empty' | 'invalid' | 'protocol';

export type UrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; error: UrlValidationError };

export type OptionalUrlValidationResult =
  | { ok: true; url: string | null }
  | { ok: false; error: 'invalid' | 'protocol' };

/**
 * Dozwolone są wyłącznie adresy http(s). `data:` / `javascript:` / `file:`
 * odrzucamy na wejściu — `image_url` trafia bezpośrednio do `<img src>`,
 * więc przepuszczenie `javascript:` byłoby wektorem XSS.
 */
export function validateHttpUrl(input: string): UrlValidationResult {
  const trimmed = input.trim();
  if (trimmed === '') return { ok: false, error: 'empty' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'invalid' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'protocol' };
  }
  if (!parsed.hostname) {
    return { ok: false, error: 'invalid' };
  }

  return { ok: true, url: parsed.toString() };
}

export function validateImageUrl(input: string): UrlValidationResult {
  return validateHttpUrl(input);
}

/** `source_url` jest opcjonalny — pusty ciąg to „brak źródła”, nie błąd. */
export function validateOptionalHttpUrl(
  input: string | null | undefined
): OptionalUrlValidationResult {
  const trimmed = (input ?? '').trim();
  if (trimmed === '') return { ok: true, url: null };

  const result = validateHttpUrl(trimmed);
  if (!result.ok) {
    return {
      ok: false,
      error: result.error === 'empty' ? 'invalid' : result.error,
    };
  }
  return { ok: true, url: result.url };
}

// ---------------------------------------------------------------------------
// Walidacja tekstów
// ---------------------------------------------------------------------------

export type TitleValidationError = 'empty' | 'too_long';

export type TitleValidationResult =
  | { ok: true; title: string }
  | { ok: false; error: TitleValidationError };

/**
 * Tytuł tablicy. Limit 120 znaków mieści się w nagłówku `.display-serif`
 * nawet na 360 px — dłuższy tytuł rozjechałby kartę na liście.
 */
export function validateBoardTitle(input: string): TitleValidationResult {
  const trimmed = input.trim();
  if (trimmed === '') return { ok: false, error: 'empty' };
  if (trimmed.length > TITLE_MAX_LENGTH) {
    return { ok: false, error: 'too_long' };
  }
  return { ok: true, title: trimmed };
}

export type NoteValidationResult =
  | { ok: true; note: string | null }
  | { ok: false; error: 'too_long' };

/** Notatka przy pozycji — pusta normalizuje się do `null`. */
export function validateNote(
  input: string | null | undefined
): NoteValidationResult {
  const trimmed = (input ?? '').trim();
  if (trimmed === '') return { ok: true, note: null };
  if (trimmed.length > NOTE_MAX_LENGTH) {
    return { ok: false, error: 'too_long' };
  }
  return { ok: true, note: trimmed };
}

// ---------------------------------------------------------------------------
// Porządkowanie
// ---------------------------------------------------------------------------

/** Tablice na liście: najnowsze pierwsze (jak galeria). */
export function sortBoards(boards: BoardWithCount[]): BoardWithCount[] {
  return [...boards].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

/** Pozycje w tablicy: rosnąco po `position`, przy remisie po `id`. */
export function sortItemsByPosition(
  items: Array<ReferenceItem>
): ReferenceItem[] {
  return [...items].sort((a, b) =>
    a.position === b.position
      ? a.id.localeCompare(b.id)
      : a.position - b.position
  );
}

/**
 * `position` dla nowej pozycji — zawsze na końcu tablicy, z krokiem
 * `ITEM_POSITION_STEP`, żeby późniejsze wstawki „pomiędzy” miały luz.
 * Pusta tablica startuje od `ITEM_POSITION_STEP` (nie od 0), tak samo jak
 * w backlogu.
 */
export function nextItemPosition(
  items: Array<Pick<ReferenceItem, 'position'>>
): number {
  if (items.length === 0) return ITEM_POSITION_STEP;
  return Math.max(...items.map((i) => i.position)) + ITEM_POSITION_STEP;
}

// ---------------------------------------------------------------------------
// Mapowanie odpowiedzi PostgREST
// ---------------------------------------------------------------------------

/**
 * `reference_items(count)` w PostgREST wraca jako tablica z jednym obiektem
 * `{ count }`. Normalizujemy to do płaskiej liczby; brak zagnieżdżenia
 * (np. gdy zapytanie nie prosiło o count) daje 0.
 */
export function toBoardWithCount(row: ReferenceBoardRow): BoardWithCount {
  const raw = row.reference_items?.[0]?.count;
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    description: row.description,
    created_at: row.created_at,
    itemCount: typeof raw === 'number' && Number.isFinite(raw) ? raw : 0,
  };
}
