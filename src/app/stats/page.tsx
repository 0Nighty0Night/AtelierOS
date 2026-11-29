'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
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
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) setSkills(parsed);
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
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          Moduł · 01
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          Diagnostyka umiejętności
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          Twoja baza startowa w skali 0–100. Suwakiem możesz korygować oceny
          ręcznie — każda zmiana zapisuje się automatycznie.
        </p>
      </header>

      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="space-y-6">
          {skills.map((s) => (
            <div key={s.key}>
              <StatBar label={s.label} value={s.value} />
              <input
                type="range"
                min={0}
                max={100}
                value={s.value}
                onChange={(e) => update(s.key, Number(e.target.value))}
                aria-label={s.label}
                className="mt-3 w-full cursor-pointer accent-[var(--c-primary)]"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:flex-row sm:items-center sm:p-8">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-ink-muted">
            Średnia
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className="font-serif text-5xl font-medium"
              style={{
                background:
                  'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              {avg}
            </span>
            <span className="font-mono text-sm text-ink-muted">/ 100</span>
          </div>
        </div>

        <button
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2 hover:text-primary"
        >
          <RotateCcw size={14} strokeWidth={1.75} />
          Reset do bazy startowej
        </button>
      </section>
    </div>
  );
}
