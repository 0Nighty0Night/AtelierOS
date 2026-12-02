import type { Language } from './types';
import {
  enDictionary,
  type Dictionary,
  type TranslationKey,
} from './dictionaries/en';
import { plDictionary } from './dictionaries/pl';

export type { Dictionary, TranslationKey };
export { enDictionary, plDictionary };

export const dictionaries: Record<Language, Dictionary> = {
  en: enDictionary,
  pl: plDictionary,
};

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Resolves a key for the given language.
 *
 * Falls back to English, then to the key itself, so a missing translation
 * shows something debuggable instead of throwing in production.
 */
export function translate(
  language: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dictionary = dictionaries[language] ?? dictionaries.en;
  const template = dictionary[key] ?? dictionaries.en[key] ?? key;

  if (!vars) return template;

  return template.replace(PLACEHOLDER, (match: string, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name)
      ? String(vars[name])
      : match
  );
}
