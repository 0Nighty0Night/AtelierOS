'use client';

import { useEffect, useState } from 'react';

export function StatBar({ label, value }: { label: string; value: number }) {
  const [v, setV] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setV(value), 40);
    return () => clearTimeout(t);
  }, [value]);

  const color =
    value < 30
      ? 'bg-rose-500'
      : value < 60
      ? 'bg-amber-500'
      : value < 85
      ? 'bg-sky-500'
      : 'bg-emerald-500';

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs uppercase tracking-wider text-zinc-400">
        <span>{label}</span>
        <span className="text-zinc-200 tabular-nums">{value} / 100</span>
      </div>
      <div className="h-3 w-full rounded bg-zinc-800 overflow-hidden">
        <div
          className={`h-full ${color} transition-all duration-700 ease-out`}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}
