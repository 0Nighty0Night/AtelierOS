'use client';

import { useI18n } from '@/lib/i18n/context';
import { skillLabelKey } from '@/lib/i18n';
import { skillKeyFromLabel } from '@/lib/markdown';

export interface ReviewData {
  header: string;
  scores: Array<{ label: string; value: number }>;
}

function scoreColor(v: number): string {
  if (v <= 3) return '#e11d48';
  if (v <= 6) return '#f59e0b';
  if (v <= 8) return '#84cc16';
  return '#22c55e';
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
          „{review.header}"
        </p>
      )}

      {review.scores.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {review.scores.map((s) => {
            /*
             * `s.label` pochodzi z `parseReviewBody(...)` — czyli surowa
             * nazwa kategorii od AI, zawsze po polsku (SYSTEM_PROMPT wymusza
             * konkretne polskie nazwy, żeby parser i zapis do bazy pozostały
             * stabilne). Na EN interfejsie trzeba ją przetłumaczyć na
             * wyświetlaniu — `skillKeyFromLabel` mapuje polską nazwę na
             * stabilny `SkillKey`, a `t(skillLabelKey(key))` daje finalny
             * string w bieżącym języku. Dla nieznanych kategorii spadamy do
             * surowego `s.label` (lepszy nietłumaczony string niż brak).
             */
            const key = skillKeyFromLabel(s.label);
            const displayLabel = key ? t(skillLabelKey(key)) : s.label;
            const pct = (s.value / 10) * 100;
            return (
              <div key={s.label} className="space-y-0.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="min-w-0 break-words text-ink-muted">
                    {displayLabel}
                  </span>
                  <span className="shrink-0 font-mono text-ink">
                    {s.value}/10
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full transition-[width] duration-700 ease-out"
                    style={{
                      width: `${pct}%`,
                      background: scoreColor(s.value),
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
