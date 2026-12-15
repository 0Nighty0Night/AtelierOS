'use client';

import { useEffect, useState } from 'react';

export function StatBar({ label, value }: { label: string; value: number }) {
  const [v, setV] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setV(value), 60);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted">
          {label}
        </span>
        <span className="font-mono text-xs tabular-nums text-ink">
          {String(value).padStart(2, '0')}
          <span className="text-ink-muted"> / 100</span>
        </span>
      </div>
      <div className="stat-track relative h-2 overflow-hidden rounded-full bg-surface-2">
        <div
          className="stat-fill relative h-full rounded-full transition-[width] duration-1000 ease-out"
          style={{
            width: `${v}%`,
            background:
              'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
            boxShadow:
              '0 0 18px color-mix(in srgb, var(--c-primary) 45%, transparent)',
          }}
        />
      </div>
    </div>
  );
}
