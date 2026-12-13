'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { ScoreBars } from '@/components/score-bars';
import { Ornament } from '@/components/atoms/ornament';
import { PersonAvatar, RatingState } from '@/components/community/work-card';
import { RatingForm } from '@/components/community/rating-form';
import { mediumLabel } from '@/components/community/critique-preferences';
import { timeAgo } from '@/lib/community-client';
import {
  RATING_CAP,
  canRate,
  formatAverage,
  scoreEntries,
  type CommunityWorkDetail,
} from '@/lib/community-works';
import { fetchWork, setWorkStatus } from '@/lib/community-works-client';

/** Strona pracy (plan §14.5): średnie, oceniający, krytyka, formularz oceny. */
export default function CritiqueWorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, language } = useI18n();
  const { user, isAdmin } = useSession();
  const [work, setWork] = useState<CommunityWorkDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchWork(id)
      .then(setWork)
      .catch(() => setMissing(true));
  }, [id]);

  useEffect(load, [load]);

  if (missing) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-sm text-ink-muted">{t('critique.notFound')}</p>
        <Link href="/critique" className="text-sm text-primary underline-offset-4 hover:underline">
          {t('critique.backToFeed')}
        </Link>
      </div>
    );
  }
  if (!work) {
    return (
      <div className="flex justify-center py-24 text-ink-muted">
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  const mine = work.user_id === user?.id;
  const full = work.scores.rater_count >= RATING_CAP;
  const bars = scoreEntries(work.scores);

  async function toggleStatus() {
    if (!work) return;
    setBusy(true);
    try {
      await setWorkStatus(work.id, work.status === 'open' ? 'closed' : 'open');
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="space-y-8">
      <Link
        href="/critique"
        className="inline-flex items-center gap-1.5 text-xs text-ink-muted transition hover:text-ink"
      >
        <ArrowLeft size={12} strokeWidth={2} />
        {t('critique.backToFeed')}
      </Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
            {work.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={work.image} alt={work.caption || t('common.work')} className="mx-auto max-h-[80vh] w-full object-contain" />
            )}
          </div>
          <Link href={`/u/${work.user_id}`} className="group flex items-center gap-3">
            <PersonAvatar person={work.author} />
            <span className="min-w-0">
              <span className="block truncate text-sm text-ink group-hover:text-primary">
                {work.author.display_name ?? t('critique.anonymous')}
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                {work.medium ? `${mediumLabel(t, work.medium)} · ` : ''}
                {timeAgo(work.created_at, language)}
              </span>
            </span>
          </Link>
          {work.caption && (
            <p className="whitespace-pre-line font-serif text-lg leading-relaxed text-ink">{work.caption}</p>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card-atelier space-y-4 border border-line bg-surface/70 p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">{t('critique.average')}</p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                  <RatingState work={work} />
                </p>
              </div>
              <span className="display-serif text-6xl leading-none text-ink">
                {formatAverage(work.scores.total_avg, language)}
              </span>
            </div>
            {bars.length > 0 ? (
              <ScoreBars scores={bars} />
            ) : (
              <p className="text-sm text-ink-muted">
                {work.status === 'open' ? t('critique.noScoresYet') : t('critique.viewOnlyNote')}
              </p>
            )}
            {work.raters.length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                  {t('critique.ratedBy', { n: work.raters.length, cap: RATING_CAP })}
                </p>
                <div className="flex flex-wrap gap-1">
                  {work.raters.map((r) => (
                    <Link key={r.id} href={`/u/${r.id}`} aria-label={r.display_name ?? ''}>
                      <PersonAvatar person={r} size={26} />
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {(mine || isAdmin) && !full && (
              <button
                type="button"
                onClick={toggleStatus}
                disabled={busy}
                className="rounded-full border border-line px-4 py-1.5 text-xs text-ink transition hover:border-primary/40 disabled:opacity-40"
              >
                {work.status === 'open' ? t('critique.closeRating') : t('critique.openRating')}
              </button>
            )}
          </section>

          {canRate(work, user?.id) && <RatingForm workId={work.id} onRated={load} />}
          {work.rated_by_me && (
            <p className="text-center text-xs text-ink-muted">{t('critique.thanks')}</p>
          )}
        </aside>
      </div>

      {work.critiques.length > 0 && (
        <section className="space-y-4">
          <Ornament>❦</Ornament>
          <h2 className="font-serif text-2xl text-ink">{t('critique.critiquesTitle')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {work.critiques.map((c) => (
              <li key={c.rater.id} className="space-y-3 rounded-2xl border border-line bg-surface/60 p-4">
                <div className="flex items-center gap-2">
                  <PersonAvatar person={c.rater} size={24} />
                  <span className="truncate text-xs text-ink">{c.rater.display_name ?? t('critique.anonymous')}</span>
                  <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.18em] text-ink-muted">
                    {timeAgo(c.created_at, language)}
                  </span>
                </div>
                {c.strengths && (
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">{t('critique.strengths')}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink">{c.strengths}</p>
                  </div>
                )}
                {c.to_consider && (
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent">{t('critique.toConsider')}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink">{c.to_consider}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
