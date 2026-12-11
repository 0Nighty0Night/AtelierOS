'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Flame, Loader2 } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { buildCalendar, currentStreak, todayIso } from '@/lib/challenges';
import type { ChallengeSummary } from '@/lib/challenges';
import { loadChallenge, toggleChallengeDay } from '@/lib/challenges-client';
import { ChallengeGrid } from '@/components/challenges/challenge-grid';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/**
 * Widok jednego wyzwania (backlog #9).
 *
 * `useParams()` zamiast prop-a `params` — Next 15 zmienił typ `params`
 * na `Promise<…>` w Server Components, a ten plik jest klientowy. Haczyk
 * `useParams()` działa niezależnie od wersji.
 *
 * Toggle jest optymistyczny: najpierw aktualizujemy `doneDays` w stanie,
 * potem wysyłamy mutację. Przy błędzie przywracamy poprzednią tablicę —
 * użytkownik widzi, że stempel „odbił się", a nie że UI skłamało.
 */
export default function ChallengeDetailPage() {
  const { user, loading: sessionLoading } = useSession();
  const { t } = useI18n();

  const params = useParams();
  const rawId = params?.id;
  const challengeId =
    typeof rawId === 'string' ? rawId : Array.isArray(rawId) ? rawId[0] : '';

  const [challenge, setChallenge] = useState<ChallengeSummary | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [busyDay, setBusyDay] = useState<number | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) {
      setLoaded(true);
      return;
    }
    if (!challengeId) {
      setLoaded(true);
      return;
    }

    let cancelled = false;
    setLoaded(false);
    setLoadError(null);

    loadChallenge(challengeId)
      .then((c) => {
        if (cancelled) return;
        setChallenge(c);
      })
      .catch((e) => {
        if (cancelled) return;
        setLoadError(
          e instanceof Error ? e.message : t('challenge.loadError')
        );
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoading, user?.id, challengeId]);

  const toggle = useCallback(
    async (day: number, nextDone: boolean) => {
      if (!challenge) return;
      setBusyDay(day);
      setToggleError(null);

      const previous = challenge.doneDays;
      const optimistic = nextDone
        ? Array.from(new Set([...previous, day]))
        : previous.filter((d) => d !== day);

      setChallenge({ ...challenge, doneDays: optimistic });

      try {
        await toggleChallengeDay(challenge.id, day, nextDone);
      } catch (e) {
        setChallenge({ ...challenge, doneDays: previous });
        setToggleError(
          e instanceof Error ? e.message : t('challenge.toggleError')
        );
      } finally {
        setBusyDay(null);
      }
    },
    [challenge, t]
  );

  if (!loaded || sessionLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('challenge.loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm text-ink">
        {t('auth.errorAuth')}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-3 rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm leading-relaxed text-ink">
        <p className="font-medium">{t('challenge.loadError')}</p>
        <p className="text-ink-muted">{loadError}</p>
        <Link
          href="/challenges"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
        >
          {t('challenge.backToList')}
        </Link>
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="space-y-3 rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm leading-relaxed text-ink">
        <p className="font-medium">{t('challenge.notFoundTitle')}</p>
        <p className="text-ink-muted">{t('challenge.notFoundDesc')}</p>
        <Link
          href="/challenges"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
        >
          {t('challenge.backToList')}
        </Link>
      </div>
    );
  }

  const cells = buildCalendar(
    challenge.days,
    challenge.startsAt,
    todayIso(),
    challenge.doneDays
  );

  const done = challenge.doneDays.length;
  const percent =
    challenge.days > 0 ? Math.round((done / challenge.days) * 100) : 0;
  const streak = currentStreak(challenge.doneDays);

  const title = t(`challenge.${challenge.slug}.title` as TranslationKey);
  const description = t(
    `challenge.${challenge.slug}.description` as TranslationKey
  );

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/challenges"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted transition hover:text-ink"
        >
          <ArrowLeft size={11} strokeWidth={2} />
          {t('challenge.backToList')}
        </Link>
      </div>

      <header className="space-y-3">
        <p className="eyebrow">{t('challenge.module')}</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          <SketchUnderline>{title}</SketchUnderline>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          {description}
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            {t('challenge.progress')}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="display-serif text-4xl text-ink">{percent}</span>
            <span className="font-mono text-xs text-ink-muted">%</span>
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {t('challenge.daysCount', { done, total: challenge.days })}
          </div>
          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-line/60">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${percent}%`,
                background:
                  'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
              }}
            />
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Flame
              size={14}
              strokeWidth={1.75}
              style={{
                color:
                  streak > 0 ? 'var(--c-primary)' : 'var(--c-ink-muted)',
              }}
            />
            {t('challenge.streak')}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="display-serif text-4xl text-ink">{streak}</span>
          </div>
        </div>
      </section>

      {toggleError && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
          <strong className="text-accent">
            {t('challenge.dbErrorLabel')}:
          </strong>{' '}
          {toggleError}
        </div>
      )}

      <section className="paper-section rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <ChallengeGrid
          cells={cells}
          onToggle={toggle}
          busyDay={busyDay}
        />
      </section>
    </div>
  );
}
