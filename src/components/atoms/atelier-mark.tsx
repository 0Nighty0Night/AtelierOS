'use client';

import { useI18n } from '@/lib/i18n/context';

// Pieczątka wariantu atelier na profilu — „ex libris”, nie kolejna pigułka.
export function AtelierMark({ mode }: { mode: string | null | undefined }) {
  const { t } = useI18n();
  if (mode !== 'mentor' && mode !== 'community') return null;
  const community = mode === 'community';
  return (
    <p className="flex items-baseline gap-2 -rotate-1 pl-1">
      <span className="font-serif text-lg italic text-ink/80">Atelier OS</span>
      <span aria-hidden className="text-ink/30">❦</span>
      <span
        className={[
          'font-mono text-[10px] uppercase tracking-[0.25em] border-b border-dashed pb-px',
          community ? 'text-accent border-accent/60' : 'text-primary border-primary/60',
        ].join(' ')}
      >
        {t(community ? 'profile.atelierCommunity' : 'profile.atelierMentor')}
      </span>
    </p>
  );
}
