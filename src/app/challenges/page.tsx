'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { ChallengeSummary } from '@/lib/challenges';
import { listChallenges } from '@/lib/challenges-client';
import { ChallengeCard } from '@/components/challenges/challenge-card';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/**
 * Lista aktywnych wyzwań (backlog #9).
 *
 * Wzorzec jak w `profile/page.tsx`: czekamy na rozstrzygnięcie sesji
 * (`SessionProvider`), potem ładujemy dane. Chronimy trasę — przy braku
 * użytkownika pokazujemy `auth.errorAuth` zamiast pustki.
 */
export default function ChallengesPage() {
  const { user, loading: sessionLoading } = useSession();
  const { t } = useI18n();

  const [items, setItems] = useState<ChallengeSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) {
      setLoaded(true);
      return;
    }

    let cancelled = false;
    setLoaded(false);
    setError(null);

    listChallenges()
      .then((list) => {
        if (!cancelled) setItems(list);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : t('challenge.loadError'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoading, user?.id]);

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

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="eyebrow">{t('challenge.module')}</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          <SketchUnderline>{t('challenge.title')}</SketchUnderline>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('challenge.subtitle')}
        </p>
      </header>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
          <strong className="text-accent">
            {t('challenge.dbErrorLabel')}:
          </strong>{' '}
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="paper-section rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-12 text-center">
          <Ornament className="mx-auto my-4 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">
            {t('challenge.emptyTitle')}
          </p>
          <p className="drop-cap mx-auto mt-2 max-w-md text-left text-sm leading-relaxed text-ink-muted">
            {t('challenge.emptyDesc')}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((c) => (
            <li key={c.id}>
              <ChallengeCard challenge={c} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
