'use client';

import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { timeAgo } from '@/lib/community-client';
import { mediumLabel } from '@/components/community/critique-preferences';
import {
  RATING_CAP,
  formatAverage,
  type CommunityAuthor,
  type CommunityWork,
} from '@/lib/community-works';

/** Awatar autora / oceniającego — ten sam wygląd co w `PostCard`. */
export function PersonAvatar({ person, size = 36 }: { person: CommunityAuthor; size?: number }) {
  const initial = (person.display_name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-xs text-white"
      style={{
        width: size,
        height: size,
        background: person.avatar_url
          ? undefined
          : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
      }}
      title={person.display_name ?? undefined}
    >
      {person.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}

/** Stan oceniania pracy w jednej linii mono: „12/25 ocen”, „tylko do obejrzenia”… */
export function RatingState({ work }: { work: CommunityWork }) {
  const { t } = useI18n();
  const n = work.scores.rater_count;
  if (work.status === 'closed') {
    return (
      <span className="inline-flex items-center gap-1">
        <Lock size={10} strokeWidth={2} />
        {n >= RATING_CAP
          ? t('critique.stateFull', { n, cap: RATING_CAP })
          : n > 0
            ? t('critique.stateClosed', { n })
            : t('critique.stateViewOnly')}
      </span>
    );
  }
  return <span>{t('critique.stateOpen', { n, cap: RATING_CAP })}</span>;
}

/**
 * Karta pracy w krytyce (plan §14.5): zdjęcie, autor, średnia jako „wielka
 * liczba” serifem i stan oceniania. Paski są na stronie pracy — w siatce
 * sześć pasków na kartę to szum.
 */
export function CommunityWorkCard({ work, rank }: { work: CommunityWork; rank?: number }) {
  const { t, language } = useI18n();
  const name = work.author.display_name ?? t('critique.anonymous');
  return (
    <Link
      href={work.post_id ? `/p/${work.post_id}` : `/critique/${work.id}`}
      className="card-atelier group flex flex-col overflow-hidden border border-line bg-surface/70 transition hover:border-primary/40 hover:ink-shadow"
    >
      <div className="relative aspect-[4/5] bg-canvas">
        {work.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={work.image}
            alt={work.caption || t('common.work')}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
          />
        )}
        {rank && (
          <span className="absolute left-2 top-2 rounded-full bg-canvas/85 px-2 py-0.5 font-mono text-[10px] tracking-[0.2em] text-ink backdrop-blur-sm">
            №{rank}
          </span>
        )}
        {work.rated_by_me && (
          <span className="absolute right-2 top-2 rounded-full bg-canvas/85 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-primary backdrop-blur-sm">
            {t('critique.ratedByMe')}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-3 p-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <PersonAvatar person={work.author} size={22} />
            <span className="truncate text-xs text-ink">{name}</span>
          </div>
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-muted">
            {work.medium ? `${mediumLabel(t, work.medium)} · ` : ''}
            {timeAgo(work.created_at, language)}
          </p>
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-muted">
            <RatingState work={work} />
          </p>
        </div>
        <span className="display-serif shrink-0 text-3xl leading-none text-ink">
          {formatAverage(work.scores.total_avg, language)}
        </span>
      </div>
    </Link>
  );
}
