'use client';

import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const QA: ReadonlyArray<[TranslationKey, TranslationKey]> = [
  ['lpx.q1', 'lpx.a1'],
  ['lpx.q2', 'lpx.a2'],
  ['lpx.q3', 'lpx.a3'],
  ['lpx.q4', 'lpx.a4'],
  ['lpx.q5', 'lpx.a5'],
];

/** Uczciwe FAQ: natywne <details>, bez JS. */
export function LandingFaq() {
  const { t } = useI18n();
  return (
    <section className="grid gap-8 md:grid-cols-[.8fr_1.2fr] md:gap-14">
      <div className="space-y-3">
        <p className="eyebrow">{t('lpx.faqEyebrow')}</p>
        <h2 className="font-serif text-3xl tracking-tight text-ink sm:text-5xl">
          {t('lpx.faqTitle')}
        </h2>
      </div>
      <div className="divide-y divide-line border-y border-line">
        {QA.map(([q, a]) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-xl text-ink [&::-webkit-details-marker]:hidden">
              {t(q)}
              <span
                aria-hidden
                className="text-accent transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-muted">
              {t(a)}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
