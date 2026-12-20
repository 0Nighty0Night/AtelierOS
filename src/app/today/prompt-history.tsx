import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { dailyPrompt, promptDate, PROMPT_WINDOW } from '@/lib/daily-prompt';

export function PromptHistory({ today, day }: { today: number; day: number }) {
  const { t, language } = useI18n();
  const [week, setWeek] = useState(
    Math.max(0, Math.floor((today - day - 1) / 7))
  );
  const newest = today - 1 - week * 7;
  const oldest = Math.max(today - PROMPT_WINDOW + 1, newest - 6);
  const format = new Intl.DateTimeFormat(
    language === 'pl' ? 'pl-PL' : 'en-GB',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }
  );
  return (
    <section id="history" className="scroll-mt-24 border-t border-line pt-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">
          {t('today.archive')}
        </h2>
        <div className="flex gap-2">
          {(['older', 'newer'] as const).map((dir, i) => (
            <button
              key={dir}
              type="button"
              className="grid size-11 place-items-center rounded-full border border-line hover:bg-surface disabled:opacity-30"
              disabled={
                i === 0 ? oldest === today - PROMPT_WINDOW + 1 : week === 0
              }
              onClick={() => setWeek(week + (i === 0 ? 1 : -1))}
              aria-label={t(`today.${dir}`)}
              title={t(`today.${dir}`)}
            >
              <ArrowRight className={i === 0 ? 'rotate-180' : ''} size={18} />
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-muted">{t('today.calendar')}</p>
      <ol
        aria-live="polite"
        className="mt-6 divide-y divide-line border-y border-line"
      >
        {Array.from({ length: newest - oldest + 1 }, (_, i) => {
          const n = newest - i;
          const iso = promptDate(n);
          const date = new Date(iso);
          const p = dailyPrompt(date, language);
          return (
            <li key={iso}>
              <Link
                href={`/today?date=${iso}`}
                prefetch={false}
                aria-current={day === n ? 'page' : undefined}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-2 py-4 hover:bg-surface aria-[current=page]:bg-primary/10 md:grid-cols-[8rem_1fr_1fr_auto]"
              >
                <time
                  dateTime={iso}
                  className="font-mono text-xs text-ink-muted"
                >
                  {format.format(date)}
                </time>
                <span className="col-start-1 font-serif text-2xl leading-tight md:col-auto">
                  {p.subject}
                </span>
                <span className="col-start-1 text-sm leading-relaxed text-ink/80 md:col-auto">
                  {p.twist}
                </span>
                <ArrowRight
                  aria-hidden
                  size={17}
                  className="col-start-2 row-start-1 row-span-3 text-accent md:col-auto md:row-auto"
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
