'use client';

import { StatBar } from '@/components/stat-bar';
import { parseSkillLines, skillKeyFromLabel } from '@/lib/markdown';
import { useI18n } from '@/lib/i18n/context';
import { skillLabelKey } from '@/lib/i18n';

export function SkillBars({ raw }: { raw: string }) {
  const { t } = useI18n();
  const items = parseSkillLines(raw);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="my-3 space-y-3">
      {items.map((it, i) => {
        /*
         * Ta sama logika co w ReviewCard: `it.label` to surowa polska
         * nazwa kategorii z bloku AI. Mapujemy ją na `SkillKey` i
         * tłumaczymy na wyświetlaniu. Fallback do raw labela dla
         * nieznanych kategorii.
         */
        const key = skillKeyFromLabel(it.label);
        const label = key ? t(skillLabelKey(key)) : it.label;
        return (
          <StatBar key={`${it.label}-${i}`} label={label} value={it.value} />
        );
      })}
    </div>
  );
}
