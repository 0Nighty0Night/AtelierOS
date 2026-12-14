'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Plus } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { PageHeader } from '@/components/atoms/page-header';
import { Ornament } from '@/components/atoms/ornament';
import { CommunityWorkCard } from '@/components/community/work-card';
import { MEDIUM_SUGGESTIONS } from '@/components/community/critique-preferences';
import { fetchWorks } from '@/lib/community-works-client';
import type { CommunityWork } from '@/lib/community-works';

/**
 * Krytyka (plan §12.2, moduł 03 wariantu Community): Wybrane tygodnia
 * (PR-W10) nad feedem prac udostępnionych do ludzkiej oceny.
 */
export default function CritiquePage() {
  const { t } = useI18n();
  const [picks, setPicks] = useState<CommunityWork[]>([]);
  const [works, setWorks] = useState<CommunityWork[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [medium, setMedium] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async (before: string | null, filter: string | null) => {
    setLoading(true);
    setError(false);
    try {
      const page = await fetchWorks({ before, medium: filter });
      setWorks((prev) => (before ? [...prev, ...page.works] : page.works));
      setNextBefore(page.nextBefore ?? null);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(null, medium);
  }, [load, medium]);

  useEffect(() => {
    fetchWorks({ sort: 'week' })
      .then((r) => setPicks(r.works))
      .catch(() => setPicks([]));
  }, []);

  const chip = (active: boolean) =>
    [
      'rounded-full border px-3 py-1 text-xs transition',
      active ? 'border-primary bg-primary text-white' : 'border-line text-ink-muted hover:text-ink',
    ].join(' ');

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={t('critique.module')}
        title={t('critique.title')}
        subtitle={t('critique.subtitle')}
        actions={
      <Link
        href="/critique/new"
        className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
      >
        <Plus size={14} strokeWidth={2.25} />
        {t('critique.share')}
      </Link>
        }
      />

      {picks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-2xl text-ink">{t('critique.weekTitle')}</h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {t('critique.weekHint')}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {picks.map((w, i) => (
              <CommunityWorkCard key={w.id} work={w} rank={i + 1} />
            ))}
          </div>
          <Ornament>✦</Ornament>
        </section>
      )}

      <section className="space-y-4">
        <div role="group" aria-label={t('critique.mediumFilter')} className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={!medium} onClick={() => setMedium(null)} className={chip(!medium)}>
            {t('critique.allMedia')}
          </button>
          {MEDIUM_SUGGESTIONS.map((m) => (
            <button key={m} type="button" aria-pressed={medium === m} onClick={() => setMedium(m)} className={chip(medium === m)}>
              {t(`medium.${m}`)}
            </button>
          ))}
        </div>

        {error && <p className="text-sm text-accent">{t('critique.loadError')}</p>}

        {!loading && !error && works.length === 0 ? (
          <div className="paper-section rounded-3xl border border-dashed border-line px-6 py-14 text-center">
            <p className="drop-cap mx-auto max-w-md text-left text-sm leading-relaxed text-ink-muted">
              {t('critique.empty')}
            </p>
            <Ornament className="mt-6" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {works.map((w) => (
              <CommunityWorkCard key={w.id} work={w} />
            ))}
          </div>
        )}

        {loading && (
          <div className="flex justify-center py-6 text-ink-muted">
            <Loader2 size={18} className="animate-spin" />
          </div>
        )}
        {!loading && nextBefore && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => load(nextBefore, medium)}
              className="rounded-full border border-line px-5 py-2 text-sm text-ink transition hover:border-primary/40"
            >
              {t('critique.loadMore')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
