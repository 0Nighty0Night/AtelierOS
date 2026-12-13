'use client';

import { useI18n } from '@/lib/i18n/context';
import { ScoreBars } from '@/components/score-bars';

export interface ReviewData {
  header: string;
  scores: Array<{ label: string; value: number }>;
}

export function ReviewCard({ review }: { review: ReviewData }) {
  const { t } = useI18n();
  if (!review.header && review.scores.length === 0) return null;

  return (
    <div className="my-3 rounded-2xl border border-line bg-surface-2/40 p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
        {t('reviewCard.title')}
      </p>

      {review.header && (
        <p className="mt-1.5 text-sm italic leading-snug text-ink">
          „{review.header}”
        </p>
      )}

      {review.scores.length > 0 && (
        <div className="mt-3">
          <ScoreBars scores={review.scores} />
        </div>
      )}
    </div>
  );
}
