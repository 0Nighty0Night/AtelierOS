/**
 * Czysta logika treści redakcyjnych (zadanie tygodnia / zadanie miesiąca /
 * wiadomość dnia).
 *
 * Trzymamy ją osobno od `editorial-client.ts` — ten sam wzorzec co
 * `challenges.ts` (czysta arytmetyka) + `challenges-client.ts` (dane).
 * Dzięki temu `vitest` testuje stałe i helpery bez importu `@supabase/ssr`.
 *
 * Zasady z CLAUDE.md:
 *  • tłumaczenia EN są źródłem prawdy, więc gdy wpis w bazie jest pusty,
 *    UI cofa się do klucza `home.*` z `en.ts` / `pl.ts`,
 *  • identyfikator rodzaju jest stabilny i zgodny z CHECK-em w migracji
 *    `0023_editorial.sql`.
 */

export type EditorialKind = 'weekly_task' | 'monthly_task' | 'daily_message';
export type EditorialLanguage = 'pl' | 'en';

export const EDITORIAL_KINDS: readonly EditorialKind[] = [
  'weekly_task',
  'monthly_task',
  'daily_message',
];

export const EDITORIAL_LANGUAGES: readonly EditorialLanguage[] = ['pl', 'en'];

/** Limity zgodne z CHECK-em w migracji — pilnujemy ich też w UI. */
export const EDITORIAL_MAX_TITLE = 120;
export const EDITORIAL_MAX_BODY = 800;

export interface EditorialEntry {
  kind: EditorialKind;
  language: EditorialLanguage;
  title: string | null;
  body: string;
  updatedAt: string | null;
}

/** Klucze `kind:language` — jedno źródło prawdy dla Map-y wpisów. */
export type EditorialMap = Map<string, EditorialEntry>;

export function isEditorialKind(value: unknown): value is EditorialKind {
  return (
    typeof value === 'string' &&
    (EDITORIAL_KINDS as readonly string[]).includes(value)
  );
}

export function isEditorialLanguage(
  value: unknown
): value is EditorialLanguage {
  return value === 'pl' || value === 'en';
}

export function editorialKey(
  kind: EditorialKind,
  language: EditorialLanguage
): string {
  return `${kind}:${language}`;
}

/**
 * Zwraca wpis dla pary (kind, language) albo `null`.
 *
 * `null` oznacza „użyj wbudowanego tłumaczenia" — UI nie musi znać żadnego
 * dodatkowego stanu, żeby obsłużyć brak danych.
 */
export function getEditorialEntry(
  map: EditorialMap | null | undefined,
  kind: EditorialKind,
  language: EditorialLanguage
): EditorialEntry | null {
  if (!map) return null;
  return map.get(editorialKey(kind, language)) ?? null;
}
