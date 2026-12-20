'use client';

import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const STEPS: ReadonlyArray<[TranslationKey, TranslationKey]> = [
  ['landing.s1t', 'landing.s1b'],
  ['landing.s2t', 'landing.s2b'],
  ['landing.s3t', 'landing.s3b'],
];

/** Trzy kroki połączone cienką linią. */
export function LandingSteps() {
  const { t } = useI18n();
  return (
    <section className="paper-section relative overflow-hidden rounded-[1.6rem] border border-line bg-surface p-6 sm:p-12">
      <p className="eyebrow">{t('landing.howEyebrow')}</p>
      <h2 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-5xl">
        {t('landing.howTitle')}
      </h2>
      <ol className="lp-sec-steps relative mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
        {STEPS.map(([title, body], i) => (
          <li key={title} className="relative space-y-3">
            <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-primary/40 bg-surface font-serif text-2xl text-primary">
              {i + 1}
            </span>
            <h3 className="font-serif text-2xl text-ink">{t(title)}</h3>
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted sm:text-base">
              {t(body)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
