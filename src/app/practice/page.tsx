'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import {
  groupByMonth,
  minutesInMonth,
  monthKey,
  sessionsCountKey,
  todayIso,
  type PracticeSession,
} from '@/lib/practice';
import {
  deletePracticeSession,
  loadPracticeSessions,
} from '@/lib/practice-client';
import { streakFromDates } from '@/lib/practice-streak';
import { PracticeForm } from '@/components/practice-form';
import { StreakLines } from '@/components/streak-lines';
import { BacklogPanel } from '@/components/backlog-panel';
import { OFFLINE_SYNCED_EVENT } from '@/lib/offline-queue';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/**
 * Dziennik praktyki — moduł `08`.
 *
 * Widok składa się z pięciu warstw:
 *   1. Nagłówek redakcyjny (module + tytuł + `SketchUnderline`).
 *   2. Widget serii dni (#20) — `StreakLines` z `streakFromDates()`.
 *      Renderuje się ZAWSZE (także przy pustym stanie), bo pusty stan
 *      to „zacznij serię", a nie brak danych.
 *   3. Podsumowanie bieżącego miesiąca (`.paper-section`) — duża liczba
 *      minut + liczba wpisów w liczbie mnogiej.
 *   4. Lista pogrupowana po miesiącu (`groupByMonth`) — miesiąc jako
 *      `.eyebrow`, wpisy na `.hairline`.
 *   5. Panel backlogu „do narysowania" (#8) — patrz `BacklogPanel`.
 *
 * Pusty stan celowo używa `<Ornament>` i `.drop-cap` (zgodnie
 * z art-direction z backlogu #5), więc pusty ekran czyta się jak
 * „otwarty notes", nie jak błąd.
 *
 * Nie mamy osobnej trasy `/practice/[id]` — wpis to zdarzenie
 * w historii, nie zasób do edycji. Klik w ikonę kosza usuwa wpis
 * po `confirm()`.
 *
 * UWAGA: `streakFromDates` żyje w `@/lib/practice-streak`, a nie
 * w `@/lib/streak`. Ten drugi plik to istniejący, używany przez profil
 * stan lokalny (`localStorage`) i NIE jest tu mieszany — patrz komentarz
 * w `src/lib/practice-streak.ts`.
 */
function useReloadOnSync() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener(OFFLINE_SYNCED_EVENT, reload);
    return () => window.removeEventListener(OFFLINE_SYNCED_EVENT, reload);
  }, []);
}

export default function PracticePage() {
  const { user, loading: sessionLoading } = useSession();
  useReloadOnSync();
  const { t, language } = useI18n();
  const locale = language === 'pl' ? 'pl-PL' : 'en-GB';

  const [sessions, setSessions] = useState<PracticeSession[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const list = await loadPracticeSessions();
      setSessions(list);
    } catch (e) {
      console.error('[practice] load failed', e);
      setError(t('practice.loadError'));
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) {
      setSessions([]);
      setLoading(false);
      return;
    }
    refresh();
  }, [sessionLoading, user?.id, refresh]);

  const handleSaved = (s: PracticeSession) => {
    setSessions((prev) => {
      const base = prev ?? [];
      // Ten sam porządek co w bazie: po `date desc`, a przy równej
      // dacie po `created_at desc` — bez tego świeżo dodany wpis
      // wracałby na koniec grupy miesiąca.
      const next = [s, ...base];
      next.sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return a.created_at < b.created_at ? 1 : -1;
      });
      return next;
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('practice.confirmDelete'))) return;
    setDeletingId(id);
    setError(null);
    try {
      await deletePracticeSession(id);
      setSessions((prev) => (prev ?? []).filter((s) => s.id !== id));
    } catch (e) {
      console.error('[practice] delete failed', e);
      setError(t('practice.deleteError'));
    } finally {
      setDeletingId(null);
    }
  };

  if (sessionLoading || (loading && sessions === null)) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('practice.loading')}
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

  const list = sessions ?? [];
  const currentYm = monthKey(todayIso());
  const currentMonthMinutes = minutesInMonth(list, currentYm);
  const grouped = groupByMonth(list);
  const totalCount = list.length;

  // Streak liczymy z tego samego źródła co lista — backlog #20 wprost
  // mówi: „logika 'co się liczy jako dzień' musi być jedną funkcją
  // współdzieloną z #5". Funkcja siedzi w `src/lib/practice-streak.ts`.
  const streak = streakFromDates(list.map((s) => s.date));

  const openNew = () => setFormOpen(true);

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="eyebrow">{t('practice.module')}</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          <SketchUnderline>{t('practice.title')}</SketchUnderline>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('practice.subtitle')}
        </p>
      </header>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
          <strong className="text-accent">{t('common.errorLabel')}:</strong>{' '}
          {error}
        </div>
      )}

      {/* --- Widget serii dni (#20) ------------------------------ */}
      <section className="rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <p className="eyebrow">{t('stats.streak')}</p>
        <div className="mt-4">
          <StreakLines streak={streak} />
        </div>
      </section>

      {list.length === 0 ? (
        <section className="paper-section rounded-3xl border border-line p-8 text-center sm:p-12">
          <Ornament className="mx-auto my-3 max-w-[12rem]" />
          <h2 className="font-serif text-2xl text-ink">{t('practice.empty')}</h2>
          <p className="drop-cap mx-auto mt-3 max-w-xl text-left text-sm leading-relaxed text-ink-muted">
            {t('practice.emptyDesc')}
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
          >
            <Plus size={12} strokeWidth={2.5} />
            {t('practice.new')}
          </button>
        </section>
      ) : (
        <>
          {/* --- Pasek podsumowania miesiąca ------------------------- */}
          <section className="paper-section rounded-3xl border border-line p-6 sm:p-8">
            <p className="eyebrow">{monthLabel(currentYm, locale)}</p>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="display-serif text-5xl leading-none text-ink">
                {currentMonthMinutes}
              </span>
              <span className="text-sm text-ink-muted">
                {t('practice.minutesThisMonth')}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                {t(sessionsCountKey(totalCount), { n: totalCount })}
              </span>
              <button
                type="button"
                onClick={openNew}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
              >
                <Plus size={12} strokeWidth={2.5} />
                {t('practice.new')}
              </button>
            </div>
          </section>

          {/* --- Lista pogrupowana po miesiącu ----------------------- */}
          <div className="space-y-8">
            {[...grouped.entries()].map(([ym, entries]) => {
              const monthMinutes = minutesInMonth(entries, ym);
              return (
                <section key={ym} className="space-y-3">
                  <header className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="eyebrow">{monthLabel(ym, locale)}</p>
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                      {t(sessionsCountKey(entries.length), {
                        n: entries.length,
                      })}{' '}
                      · {monthMinutes} min
                    </span>
                  </header>

                  <ul className="space-y-1">
                    {entries.map((entry, idx) => (
                      <li key={entry.id}>
                        {idx > 0 && <span className="hairline mb-1 block" />}
                        <PracticeEntry
                          entry={entry}
                          onDelete={handleDelete}
                          deleting={deletingId === entry.id}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}

      {/* --- Backlog „do narysowania" (#8) ---------------------- */}
      <BacklogPanel />

      <PracticeForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}

/** Formatowanie klucza `YYYY-MM` na nazwę miesiąca w lokalnym locale. */
function monthLabel(ym: string, locale: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
  });
}

interface PracticeEntryProps {
  entry: PracticeSession;
  onDelete: (id: string) => void;
  deleting: boolean;
}

function PracticeEntry({ entry, onDelete, deleting }: PracticeEntryProps) {
  const { t, language } = useI18n();
  const locale = language === 'pl' ? 'pl-PL' : 'en-GB';

  // Format daty jak w „dzienniku": dzień + miesiąc skrócony, dzień tygodnia
  // pomijamy — miesiąc jest już w nagłówku grupy.
  const [y, m, d] = entry.date.split('-').map(Number);
  const dateLabel =
    y && m && d
      ? new Date(y, m - 1, d).toLocaleDateString(locale, {
          day: '2-digit',
          month: 'short',
          weekday: 'short',
        })
      : entry.date;

  const moodKey: TranslationKey | null =
    entry.mood && entry.mood >= 1 && entry.mood <= 5
      ? (`practice.mood.${entry.mood}` as TranslationKey)
      : null;

  return (
    <article className="flex items-start gap-3 rounded-2xl border border-transparent px-2 py-2 transition hover:border-line/60 hover:bg-surface-2/30">
      <div className="w-20 shrink-0">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
          {dateLabel}
        </span>
        <div className="mt-0.5 font-serif text-lg leading-none text-ink">
          {entry.minutes}
          <span className="ml-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            min
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        {entry.skill_ids.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {entry.skill_ids.map((k) => (
              <span
                key={k}
                className="rounded-full border border-line bg-surface-2/40 px-2 py-0.5 text-[10px] text-ink-muted"
              >
                {t(`skill.${k}` as TranslationKey)}
              </span>
            ))}
            {moodKey && (
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] text-ink">
                {t(moodKey)}
              </span>
            )}
          </div>
        )}
        {entry.image_data && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.image_data} alt="" className="mt-2 max-h-48 rounded-xl border border-line object-contain" />
        )}
        <p className="mt-1 break-words text-sm text-ink">
          {entry.note ? (
            entry.note
          ) : (
            <span className="text-ink-muted">{t('practice.noNote')}</span>
          )}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onDelete(entry.id)}
        disabled={deleting}
        aria-label={t('practice.delete')}
        title={t('practice.delete')}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-muted transition hover:border-accent/50 hover:bg-accent/10 hover:text-accent disabled:opacity-40"
      >
        {deleting ? (
          <Loader2 size={13} className="animate-spin" />
        ) : (
          <Trash2 size={13} strokeWidth={1.75} />
        )}
      </button>
    </article>
  );
}
