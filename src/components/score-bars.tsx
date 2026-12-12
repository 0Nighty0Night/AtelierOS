'use client';

import { useI18n } from '@/lib/i18n/context';
import { skillLabelKey } from '@/lib/i18n';
import { skillKeyFromLabel } from '@/lib/markdown';
import { scoreColor } from '@/lib/score-color';
import type { SkillKey } from '@/lib/types';

/**
 * Kształt wejścia pasków oceny. Strukturalnie zgodny z `MentorScore`
 * z `community-client.ts` (`{ label, value }`), ale z opcjonalnym `key`
 * — na wypadek gdyby w przyszłości model zaczął nosić `SkillKey`
 * bezpośrednio (patrz plan Społeczności, Sektor 3.5: `0026_mentor_scores_key.sql`).
 * Dziś `key` nie jest używane, ale gdy się pojawi, `ScoreBars` je
 * preferuje zamiast mapować z `label`.
 */
export interface ScoreBarEntry {
  key?: SkillKey;
  label: string;
  value: number;
}

/**
 * Lista pasków oceny mentora (1–10 w sześciu kategoriach). Jeden atom
 * dla dwóch miejsc, które wcześniej miały **identyczną** pętlę:
 * `PostCard` (pod wpisem) i `ReviewCard` (w odpowiedzi czatu).
 *
 * Padding celowo NIE jest tu — zostaje w konsumencie:
 *   • `PostCard` — wewnątrz `<div className="mt-2 rounded-2xl border
 *     border-line bg-surface-2/40 p-3">`, więc dostaje `p-3` od wrappera,
 *   • `ReviewCard` — wewnątrz `<div className="my-3 rounded-2xl border
 *     border-line bg-surface-2/40 p-4">`, więc dostaje `p-4`.
 * Różnica p-3 vs p-4 jest świadoma (pod wpisem ciaśniej, w odpowiedzi
 * mentora luźniej); nie ujednolicamy.
 *
 * Tłumaczenie etykiet: `skillKeyFromLabel` mapuje polskie nazwy od AI
 * („Anatomia i proporcje") na stabilny `SkillKey`, a `t(skillLabelKey(key))`
 * daje finalny string w bieżącym języku. Na nieznanych etykietach — raw
 * `s.label` (bezpieczniejszy od pokazywania surowego klucza).
 */
export function ScoreBars({ scores }: { scores: ScoreBarEntry[] }) {
  const { t } = useI18n();
  if (!scores || scores.length === 0) return null;

  return (
    <div className="space-y-1.5">
      {scores.map((s) => {
        const skillKey = s.key ?? skillKeyFromLabel(s.label);
        const displayLabel = skillKey
          ? t(skillLabelKey(skillKey))
          : s.label;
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
  );
}
