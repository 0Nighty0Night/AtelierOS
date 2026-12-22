/**
 * Language primitives shared by the server and the client.
 *
 * The cookie is the source of truth so that the server can render the correct
 * `<html lang>` and the correct dictionary during SSR (no flash of the wrong
 * language). localStorage mirrors it for quick client-side reads.
 */

export const LANGUAGES = ['en', 'pl'] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'en';

export const LANGUAGE_STORAGE_KEY = 'atelier-os:language';
export const LANGUAGE_COOKIE_NAME = 'atelier-os:language';

/** One year, in seconds. */
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLanguage(value: unknown): value is Language {
  return (
    typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
  );
}

/**
 * Language for a visitor who has not picked one yet: Polish when it is the
 * browser's first choice, otherwise the default.
 */
export function preferredLanguage(acceptLanguage: string | null): Language {
  const first = acceptLanguage?.split(/[,;]/)[0]?.trim().toLowerCase();
  return first === 'pl' || first?.startsWith('pl-') ? 'pl' : DEFAULT_LANGUAGE;
}
