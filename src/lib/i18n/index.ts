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

/**
 * Klucz tłumaczenia dla nazwy umiejętności — na podstawie stabilnego
 * identyfikatora `SkillKey` ('anatomy', 'pose', 'line', 'color', 'light',
 * 'detail').
 *
 * Używany przez warstwy, które wyświetlają paski lub recenzje mentora
 * (ReviewCard, SkillBars). Wcześniej wyświetlały surowe `label` z bazy lub
 * z odpowiedzi AI — a te są ZAWSZE po polsku (`SYSTEM_PROMPT` w
 * `defaults.ts` wymusza konkretne polskie nazwy kategorii, żeby parser i
 * mapa pozostały stabilne). W efekcie na EN interfejsie widniał polski
 * tekst.
 *
 * Dynamiczne klucze budujemy identycznie jak rangi (`rank.<id>.name`) i
 * motywy (`theme.<id>.name`) — patrz CLAUDE.md.
 */
export function skillLabelKey(skillKey: string): TranslationKey {
  return `skill.${skillKey}` as TranslationKey;
}
