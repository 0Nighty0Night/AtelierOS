'use client';

import { useI18n } from '@/lib/i18n/context';

/** Dwa atelier: dwie wyraźne, różne karty. */
export function LandingAteliers() {
  const { t } = useI18n();
  return (
    <section className="space-y-8">
      <div className="space-y-3 text-center">
        <p className="eyebrow justify-center">{t('home.ateliersEyebrow')}</p>
        <h2 className="font-serif text-3xl tracking-tight text-ink sm:text-5xl">
          {t('home.ateliersTitle')}
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(['mentor', 'community'] as const).map((mode) => (
          <div
            key={mode}
            className={`lp-sec-card paper-section relative space-y-4 overflow-hidden rounded-[1.4rem] border p-7 sm:p-9 ${
              mode === 'mentor'
                ? 'border-primary/30 bg-primary/[0.06]'
                : 'border-accent/30 bg-accent/[0.06]'
            }`}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">
              Atelier OS · {t(`workspace.${mode}.tag`)}
            </p>
            <h3 className="font-serif text-3xl text-ink sm:text-4xl">
              {t(`workspace.${mode}.name`)}
            </h3>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
              {t(`workspace.${mode}.desc`)}
            </p>
          </div>
        ))}
      </div>
      <p className="text-center font-serif text-lg italic text-ink-muted">
        {t('home.ateliersNote')}
      </p>
    </section>
  );
}
