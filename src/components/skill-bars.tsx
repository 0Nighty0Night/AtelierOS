'use client';

import { StatBar } from '@/components/stat-bar';
import { parseSkillLines } from '@/lib/markdown';

export function SkillBars({ raw }: { raw: string }) {
  const items = parseSkillLines(raw);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="my-3 space-y-3">
      {items.map((it, i) => (
        <StatBar key={`${it.label}-${i}`} label={it.label} value={it.value} />
      ))}
    </div>
  );
}
