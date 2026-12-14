'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { GUIDE } from '@/lib/guide';
import { MODULES } from '@/components/studio-rail';
import { visibleIn } from '@/lib/workspace';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/** Samouczek: co jest gdzie i do czego służy — osobno dla Mentora i Community. */
export default function GuidePage() {
  const { t, language } = useI18n();
  const { workspaceMode } = useSession();
  if (!workspaceMode) return null;
  const guide = GUIDE[workspaceMode];
  // Numer = pozycja w pasku bocznym (te same numery co w menu); karta nie jest modułem.
  const railHrefs = MODULES.filter((m) => visibleIn(m.href, workspaceMode)).map((m) => m.href);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3">
        <span className="eyebrow">{t('nav.guide')}</span>
        <h1 className="display-serif text-4xl text-ink sm:text-5xl">
          <SketchUnderline>{t('nav.guide')}</SketchUnderline>
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">{guide.intro[language]}</p>
      </header>
      <Ornament />
      <ol className="space-y-4">
        {guide.entries.map((entry) => (
          <li key={entry.href} className="card-atelier border border-line bg-surface/70 p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-xl text-ink">
                <span className="mr-2 font-mono text-xs text-ink-muted">{railHrefs.includes(entry.href) ? String(railHrefs.indexOf(entry.href) + 1).padStart(2, '0') : '··'}</span>
                {entry.title[language]}
              </h2>
              <Link href={entry.href} className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-primary hover:underline">
                {t('guide.open')} →
              </Link>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{entry.body[language]}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
