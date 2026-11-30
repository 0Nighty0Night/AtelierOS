import 'server-only';
import { cookies } from 'next/headers';
import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE_NAME, isLanguage } from './types';
import type { Language } from './types';

/**
 * Reads the language cookie during SSR so `layout.tsx` can render
 * `<html lang="…">` and pass `initialLanguage` to the provider.
 *
 * When no cookie is set, the default (English) is used.
 */
export async function getServerLanguage(): Promise<Language> {
  const store = await cookies();
  const value = store.get(LANGUAGE_COOKIE_NAME)?.value;
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}
