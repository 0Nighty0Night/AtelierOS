'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { todayIso, type PracticeSession } from '@/lib/practice';
import { buildYearGrid } from '@/lib/practice-heatmap';
import { streakFromDates } from '@/lib/practice-streak';

const OPACITY = [0.07, 0.3, 0.5, 0.75, 1];

/** „Rok w kratkach": każda kratka to dzień, im ciemniej, tym więcej minut rysowania. */
export function PracticeHeatmap({ sessions }: { sessions: PracticeSession[] }) {
  const { t, language } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const weeks = useMemo(() => buildYearGrid(sessions, todayIso()), [sessions]);
  const [busy, setBusy] = useState(false);
  const days = weeks.flat().filter((c) => c.minutes > 0).length;

  // Najnowsze tygodnie po prawej — przewijamy tam na starcie (wąski telefon).
  useEffect(() => {
    scroller.current?.scrollTo({ left: 99999 });
  }, []);

  async function share() {
    setBusy(true);
    try {
      const [{ createPracticeCardImage }, { downloadBlob }] = await Promise.all([
        import('@/lib/practice-card-image'),
        import('@/lib/artist-card-image'),
      ]);
      const st = streakFromDates(sessions.map((x) => x.date));
      const { blob, fileName } = await createPracticeCardImage({
        sessions,
        today: todayIso(),
        streak: st.current,
        best: st.best,
        language: language === 'pl' ? 'pl' : 'en',
      });
      downloadBlob(blob, fileName);
    } catch (e) {
      console.error('[practice] card failed', e);
    } finally {
      setBusy(false);
    }
  }

  const label = (iso: string, minutes: number) =>
    `${new Date(iso + 'T00:00:00').toLocaleDateString(language === 'pl' ? 'pl-PL' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}: ${t('heatmap.minutes', { n: minutes })}`;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">{t('heatmap.title')}</p>
        <span className="font-mono text-[11px] text-ink-muted">
          {t('heatmap.days', { n: days })}
        </span>
      </div>
      <div ref={scroller} className="-mx-1 overflow-x-auto px-1 pb-1">
        <div
          className="grid w-max grid-flow-col grid-rows-7 gap-[3px]"
          role="img"
          aria-label={t('heatmap.days', { n: days })}
        >
          {weeks.flat().map((c) => (
            <span
              key={c.date}
              title={c.future ? undefined : label(c.date, c.minutes)}
              className="h-3 w-3 rounded-[3px] bg-primary"
              style={{ opacity: c.future ? 0 : OPACITY[c.level] }}
            />
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={share}
        disabled={busy || sessions.length === 0}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 font-mono text-[11px] text-ink-muted transition hover:text-ink disabled:opacity-40"
      >
        <Download size={12} />
        {t('heatmap.card')}
      </button>
      <div className="flex items-center justify-end gap-1.5 font-mono text-[10px] text-ink-muted" aria-hidden>
        {t('heatmap.less')}
        {OPACITY.map((o) => (
          <span key={o} className="h-2.5 w-2.5 rounded-[3px] bg-primary" style={{ opacity: o }} />
        ))}
        {t('heatmap.more')}
      </div>
    </div>
  );
}
