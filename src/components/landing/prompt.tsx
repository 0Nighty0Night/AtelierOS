'use client';

import { useI18n } from '@/lib/i18n/context';

/** Zajawka tematu dnia: duży cytat w stylu kartki z dziennika. */
export function LandingPrompt() {
  const { t } = useI18n();
  return (
    <section className="grid items-center gap-8 md:grid-cols-[1fr_1.1fr] md:gap-14">
      <div className="space-y-3">
        <p className="eyebrow">{t('lpx.promptEyebrow')}</p>
        <h2 className="font-serif text-3xl tracking-tight text-ink sm:text-5xl">
          {t('lpx.promptTitle')}
        </h2>
        <p className="max-w-md text-base leading-relaxed text-ink-muted">
          {t('lpx.promptBody')}
        </p>
      </div>
      <figure className="relative -rotate-1 border border-line bg-surface p-7 shadow-[0_20px_40px_-28px_rgba(0,0,0,.35)] sm:p-9">
        <figcaption className="font-mono text-[11px] uppercase tracking-[.2em] text-accent">
          {t('lpx.promptTag')}
        </figcaption>
        <blockquote className="mt-4 font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
          {t('home.prompt.1')}
        </blockquote>
      </figure>
    </section>
  );
}
