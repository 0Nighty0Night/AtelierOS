'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';
import {
  Thought,
  thoughtExpired,
  thoughtRemainingLabel,
} from '@/lib/thoughts-client';

/**
 * Myśl (24 h) widoczna na profilu — cudzym i własnym. Renderuje `null`, gdy
 * wpis już wygasł (baza nie ma crona, więc „trupy" filtrujemy w UI).
 */
export function ThoughtCard({
  thought,
  className,
}: {
  thought: Thought;
  className?: string;
}) {
  const { t, language } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  if (thoughtExpired(thought, now)) return null;

  return (
    <div
      className={[
        'rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm',
        className ?? '',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
          {t('thoughts.profileTitle')}
        </span>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-primary">
          {thoughtRemainingLabel(thought, language, now)}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words font-serif text-lg leading-snug text-ink">
        <span className="mr-1.5">💭</span>
        {thought.content}
      </p>
    </div>
  );
}
