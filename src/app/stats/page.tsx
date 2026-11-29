'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  Eye,
  Flame,
  Lightbulb,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { StatBar } from '@/components/stat-bar';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { getRank } from '@/lib/ranks';
import { getStreakStatus } from '@/lib/streak';
import { Skill } from '@/lib/types';
import { loadProfile } from '@/lib/profile-client';

const QUICK_ACTIONS = [
  {
    id: 'task',
    label: 'Daj zadanie na dziś',
    prompt: 'Daj zadanie na dziś',
    icon: Sparkles,
  },
  {
    id: 'wip',
    label: 'Przegląd WIP',
    prompt: 'Przegląd WIP',
    icon: Eye,
  },
  {
    id: 'idea',
    label: 'Pomysł na postać',
    prompt: 'Pomysł na postać',
    icon: Lightbulb,
  },
  {
    id: 'update',
    label: 'Aktualizacja statystyk',
    prompt: 'Aktualizacja statystyk',
    icon: TrendingUp,
  },
] as const;

interface StreakView {
  count: number;
  lastDate: string;
}

export default function StatsPage() {
  const router = useRouter();
  const [skills, setSkills] = useState<Skill[]>(DEFAULT_SKILLS);
  const [streak, setStreak] = useState<StreakView>({ count: 0, lastDate: '' });

  useEffect(() => {
    loadProfile().then((p) => {
      if (!p) return;
      setSkills(p.skills);
      setStreak({ count: p.streak_count, lastDate: p.streak_last_date });
    });
  }, []);

  function runQuickAction(prompt: string) {
    router.push(`/chat?prompt=${encodeURIComponent(prompt)}`);
  }

  const avg = skills.length
    ? Math.round(skills.reduce((a, s) => a + s.value, 0) / skills.length)
    : 0;

  const rank = getRank(avg);
  const streakStatus = getStreakStatus(streak);
  const streakLabel =
    streakStatus === 'active'
      ? 'dzień aktywny'
      : streakStatus === 'risk'
      ? 'utrzymaj serię'
      : streakStatus === 'broken'
      ? 'seria przerwana'
      : 'zacznij serię';
  const streakColor =
    streakStatus === 'active'
      ? 'var(--c-primary)'
      : streakStatus === 'risk'
      ? 'var(--c-accent)'
      : 'var(--c-ink-muted)';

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
          Baza startowa w skali 0–100. Paski aktualizuje wyłącznie mentor AI —
          po przeglądzie pracy albo na komendę „Aktualizacja statystyk".
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Award size={14} strokeWidth={1.75} />
            Ranga
          </div>
          <div className="mt-2 font-serif text-2xl text-ink">{rank.name}</div>
          <div className="mt-1 text-xs text-ink-muted">{rank.description}</div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Target size={14} strokeWidth={1.75} />
            Średnia
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className="font-serif text-4xl font-medium"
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
            <span className="font-mono text-xs text-ink-muted">/ 100</span>
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Flame
              size={14}
              strokeWidth={1.75}
              style={{ color: streakColor }}
            />
            Seria dni
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-medium text-ink">
              {streak.count}
            </span>
            <span className="font-mono text-xs text-ink-muted">dni</span>
          </div>
          <div className="mt-1 text-xs" style={{ color: streakColor }}>
            {streakLabel}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="space-y-6">
          {skills.map((s) => (
            <StatBar key={s.key} label={s.label} value={s.value} />
          ))}
        </div>
        <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-line/60 pt-4 sm:flex-row sm:items-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/70">
            paski ustawia mentor AI · skala 0–100 względem wybranego stylu
          </p>
          <button
            onClick={() => runQuickAction('Aktualizacja statystyk')}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
          >
            <TrendingUp size={14} strokeWidth={2} />
            Poproś o aktualizację
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">Szybkie akcje</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            mentor · on demand
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                onClick={() => runQuickAction(action.prompt)}
                className="group flex flex-col items-start gap-2 rounded-2xl border border-line bg-surface/70 p-4 text-left backdrop-blur-sm transition hover:border-primary/50 hover:bg-surface-2/70"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                    boxShadow:
                      '0 6px 18px color-mix(in srgb, var(--c-primary) 30%, transparent)',
                  }}
                >
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <span className="text-sm leading-snug text-ink">
                  {action.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
