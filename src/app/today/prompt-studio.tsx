'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw, Share2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { PromptHistory } from './prompt-history';
import { dailyPrompt, promptDate } from '@/lib/daily-prompt';

const DURATIONS = [5, 15, 30] as const;

const fmt = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function PromptStudio({ today, day }: { today: number; day: number }) {
  const { t, language } = useI18n();
  const { user } = useSession();
  const date = promptDate(day);
  const p = dailyPrompt(new Date(date), language);
  const label = new Date(date).toLocaleDateString(
    language === 'pl' ? 'pl-PL' : 'en-GB',
    { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }
  );
  const [mins, setMins] = useState<number>(DURATIONS[0]);
  const [left, setLeft] = useState(DURATIONS[0] * 60);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const endRef = useRef(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setRunning(false);
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  function pick(m: number) {
    setMins(m);
    setLeft(m * 60);
    setRunning(false);
  }
  function toggle() {
    if (running) return setRunning(false);
    const start = left === 0 ? mins * 60 : left;
    endRef.current = Date.now() + start * 1000;
    setLeft(start);
    setRunning(true);
  }

  async function share() {
    const text = `${label}: ${p.subject} — ${p.twist}`;
    const url = `${location.origin}/today?date=${date}`;
    try {
      if (navigator.share)
        await navigator.share({ title: 'Atelier OS', text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* anulowane przez użytkownika */
    }
  }

  const progress = left / (mins * 60);
  return (
    <div className="space-y-10 pb-8 text-ink sm:space-y-14">
      <div>
        <nav className="flex items-center justify-between border-b border-line text-sm">
          <Link
            className="inline-flex items-center gap-2 py-4 hover:underline"
            href={day === today ? '/' : '/today'}
          >
            <ArrowRight aria-hidden size={15} className="rotate-180" />
            {t(day === today ? 'today.home' : 'today.current')}
          </Link>
          <a
            href="#history"
            className="py-4 underline decoration-accent underline-offset-4"
          >
            {t('today.archive')}
          </a>
        </nav>
        <div className="grid items-center gap-8 pt-8 md:grid-cols-[1.4fr_1fr] md:gap-12 md:pt-12">
          <header>
            <p className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-widest">
              <span className="text-accent">{t('lpx.promptTag')}</span>
              <span aria-hidden>·</span>
              <time dateTime={date}>{label}</time>
            </p>
            <h1 className="my-6 font-serif text-5xl font-medium leading-[.99] tracking-tight text-balance sm:text-7xl">
              {p.subject}
            </h1>
            <div className="mt-8 border-l-2 border-accent pl-5">
              <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
                {t('today.rule')}
              </p>
              <p className="mt-2 font-serif text-2xl italic leading-tight sm:text-3xl">
                {p.twist}
              </p>
            </div>
            {day === today && (
              <Link
                href="/sketch"
                className="mr-5 mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm text-canvas hover:opacity-85"
              >
                {t('sketch.here')} <ArrowRight size={16} aria-hidden />
              </Link>
            )}
            <button
              type="button"
              onClick={share}
              className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm hover:underline"
            >
              <Share2 size={16} aria-hidden />
              <span aria-live="polite">
                {t(copied ? 'today.copied' : 'today.sharePrompt')}
              </span>
            </button>
          </header>
          <section className="paper-section ink-shadow flex flex-col items-center gap-5 rounded-2xl border border-line bg-surface px-3 py-7">
            <div
              className="flex gap-1 rounded-full bg-surface-2 p-1"
              role="group"
              aria-label={t('today.length')}
            >
              {DURATIONS.map((m) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={mins === m}
                  onClick={() => pick(m)}
                  className={`min-h-11 rounded-full px-3 text-sm transition-colors ${mins === m ? 'bg-ink text-canvas' : 'hover:bg-line'}`}
                >
                  {m} min
                </button>
              ))}
            </div>
            <div className="relative grid aspect-square w-48 place-items-center sm:w-56">
              <svg
                aria-hidden
                viewBox="0 0 200 200"
                className="absolute inset-0 size-full"
              >
                {Array.from({ length: 60 }, (_, i) => (
                  <path
                    key={i}
                    d={i % 5 ? 'M100 4v5' : 'M100 3v11'}
                    transform={`rotate(${i * 6} 100 100)`}
                    stroke="currentColor"
                    opacity={i % 5 ? 0.28 : 0.8}
                    strokeWidth={i % 5 ? 1 : 2}
                  />
                ))}
                <circle
                  cx="100"
                  cy="100"
                  r="79"
                  fill="none"
                  stroke="var(--c-line)"
                  strokeWidth="4"
                />
                <circle
                  cx="100"
                  cy="100"
                  r="79"
                  fill="none"
                  stroke="var(--c-accent)"
                  strokeWidth="4"
                  pathLength="1"
                  strokeDasharray={`${progress} 1`}
                  transform="rotate(-90 100 100)"
                />
              </svg>
              <span
                role="timer"
                className="font-mono text-4xl tracking-tight tabular-nums sm:text-5xl"
              >
                {fmt(left)}
              </span>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={toggle}
                className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-7 text-sm text-canvas hover:opacity-85"
              >
                {running ? <Pause size={16} /> : <Play size={16} />}
                {t(running ? 'today.pause' : 'today.start')}
              </button>
              <button
                type="button"
                onClick={() => pick(mins)}
                aria-label={t('today.reset')}
                className="grid size-11 place-items-center rounded-full border border-line hover:bg-surface-2"
              >
                <RotateCcw size={16} />
              </button>
            </div>
            {left === 0 && (
              <p role="status" className="text-center text-sm">
                {t('today.done')}
              </p>
            )}
          </section>
        </div>
      </div>
      <PromptHistory today={today} day={day} />
      <section className="flex flex-wrap items-center justify-between gap-5 border-t border-line pt-7">
        <p className="max-w-lg text-sm leading-relaxed">
          {t(user ? 'today.bodyMember' : 'today.guest')}
        </p>
        <Link
          href={user ? '/practice' : '/register?next=/practice'}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm text-canvas"
        >
          {t(user ? 'today.ctaMember' : 'today.ctaGuest')}
          <ArrowRight size={16} />
        </Link>
        {!user && (
          <Link
            href="/showcase"
            className="inline-flex min-h-11 items-center text-sm underline decoration-accent underline-offset-4"
          >
            {t('landing.browseShowcase')}
          </Link>
        )}
      </section>
    </div>
  );
}
