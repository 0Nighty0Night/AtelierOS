import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { dailyPrompt, promptDate, PROMPT_WINDOW } from '@/lib/daily-prompt';
import { promptArt } from '@/lib/prompt-art';

export function PromptHistory({ today, day }: { today: number; day: number }) {
  const { t, language } = useI18n();
  const [week, setWeek] = useState(
    Math.max(0, Math.floor((today - day - 1) / 7))
  );
  const newest = today - 1 - week * 7;
  const oldest = Math.max(today - PROMPT_WINDOW + 1, newest - 6);
  const format = new Intl.DateTimeFormat(
    language === 'pl' ? 'pl-PL' : 'en-GB',
    { day: 'numeric', month: 'short', timeZone: 'UTC' }
  );
  return (
    <section id="history" className="td-past">
      <header>
        <h2>{t('today.archive')}</h2>
        <p>{t('today.calendar')}</p>
        <div>
          {(['older', 'newer'] as const).map((dir, i) => (
            <button
              key={dir}
              type="button"
              className="works-round"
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
      </header>
      <ol aria-live="polite">
        {Array.from({ length: newest - oldest + 1 }, (_, i) => {
          const n = newest - i;
          const iso = promptDate(n);
          const date = new Date(iso);
          const p = dailyPrompt(date, language);
          const art = promptArt(n);
          return (
            <li key={iso} style={{ '--r': art.w / art.h } as CSSProperties}>
              <Link
                href={`/today?date=${iso}`}
                prefetch={false}
                aria-current={day === n ? 'page' : undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art.src} alt="" loading="lazy" decoding="async" />
                <span>
                  <time dateTime={iso}>{format.format(date)}</time>
                  <strong>{p.subject}</strong>
                  <em>{p.twist}</em>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
