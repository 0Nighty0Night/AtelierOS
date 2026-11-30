'use client';

import { useI18n } from '@/lib/i18n/context';
import { LANGUAGES, type Language } from '@/lib/i18n/types';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const SHORT_LABEL: Record<Language, string> = {
  en: 'EN',
  pl: 'PL',
};

const FULL_LABEL_KEY: Record<Language, TranslationKey> = {
  en: 'language.en',
  pl: 'language.pl',
};

export function LanguageSwitcher({
  layout = 'inline',
}: {
  layout?: 'inline' | 'stacked';
}) {
  const { language, setLanguage, t } = useI18n();
  const stacked = layout === 'stacked';

  return (
    <div
      className={
        stacked
          ? 'flex flex-col gap-2 sm:flex-row sm:items-center'
          : 'flex items-center gap-3'
      }
    >
      <span className="text-sm text-ink-muted">{t('language.label')}</span>
      <div
        role="group"
        aria-label={t('a11y.language')}
        className="inline-flex w-fit rounded-full border border-line/60 bg-surface/60 p-0.5"
      >
        {LANGUAGES.map((code) => {
          const active = code === language;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              aria-pressed={active}
              aria-label={t(FULL_LABEL_KEY[code])}
              title={t(FULL_LABEL_KEY[code])}
              className={[
                'rounded-full px-3 py-1 font-mono text-xs transition-colors',
                active
                  ? 'bg-primary text-white'
                  : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {SHORT_LABEL[code]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
