'use client';

import { useEffect, useState } from 'react';
import { StatBar } from '@/components/stat-bar';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { Skill } from '@/lib/types';

const STORAGE_KEY = 'atelier-os:skills';

export default function StatsPage() {
  const [skills, setSkills] = useState<Skill[]>(DEFAULT_SKILLS);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setSkills(JSON.parse(raw));
      } catch {}
    }
  }, []);

  function update(key: string, value: number) {
    const clamped = Math.max(0, Math.min(100, value));
    const next = skills.map((s) =>
      s.key === key ? { ...s, value: clamped } : s
    );
    setSkills(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function reset() {
    setSkills(DEFAULT_SKILLS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SKILLS));
  }

  const avg = Math.round(
    skills.reduce((a, s) => a + s.value, 0) / skills.length
  );

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-mono text-2xl">DIAGNOSTYKA UMIEJĘTNOŚCI</h1>
        <p className="text-sm text-zinc-400">
          Skala 0–100. Suwakiem możesz korygować oceny ręcznie.
        </p>
      </header>

      <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-6 space-y-5">
        {skills.map((s) => (
          <div key={s.key}>
            <StatBar label={s.label} value={s.value} />
            <input
              type="range"
              min={0}
              max={100}
              value={s.value}
              onChange={(e) => update(s.key, Number(e.target.value))}
              className="mt-2 w-full accent-emerald-500"
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-zinc-500">
            Średnia
          </div>
          <div className="font-mono text-2xl text-emerald-400">{avg} / 100</div>
        </div>
        <button
          onClick={reset}
          className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800"
        >
          Reset do bazy startowej
        </button>
      </div>
    </div>
  );
}
