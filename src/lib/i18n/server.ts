import 'server-only';
import { cookies, headers } from 'next/headers';
import { LANGUAGE_COOKIE_NAME, isLanguage, preferredLanguage } from './types';
import type { Language } from './types';

/**
 * Reads the language cookie during SSR so `layout.tsx` can render
 * `<html lang="…">` and pass `initialLanguage` to the provider.
 *
 * Without a cookie the browser's `Accept-Language` decides (Polish or English).
 */
export async function getServerLanguage(): Promise<Language> {
  const store = await cookies();
  const value = store.get(LANGUAGE_COOKIE_NAME)?.value;
  if (isLanguage(value)) return value;
  return preferredLanguage((await headers()).get('accept-language'));
}
