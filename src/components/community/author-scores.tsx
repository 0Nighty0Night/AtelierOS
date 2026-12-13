'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';
import { ScoreBars } from '@/components/score-bars';
import { formatAverage, scoreEntries, type CommunityScores } from '@/lib/community-works';

/**
 * Średnie z ludzkich ocen na profilu publicznym (plan §14.5, decyzja 7:
 * widoczne w obu wariantach, tylko do odczytu). Bez ocen — nic nie rysuje.
 */
export function CommunityAuthorScores({ userId }: { userId: string }) {
  const { t, language } = useI18n();
  const [scores, setScores] = useState<(CommunityScores & { works_rated: number; ratings_received: number }) | null>(null);

  useEffect(() => {
    createClient()
      .from('community_author_scores')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => setScores(data ?? null));
  }, [userId]);

  const bars = scoreEntries(scores);
  if (!scores || bars.length === 0) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
      <div className="mb-6 flex items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-ink">{t('communityStats.profileTitle')}</h2>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {t('communityStats.averageHint', { works: scores.works_rated, n: scores.ratings_received })}
          </p>
        </div>
        <span className="display-serif text-5xl leading-none text-ink">
          {formatAverage(scores.total_avg, language)}
        </span>
      </div>
      <ScoreBars scores={bars} />
    </section>
  );
}
