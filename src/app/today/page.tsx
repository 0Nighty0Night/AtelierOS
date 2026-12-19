'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw, Share2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { Ornament } from '@/components/atoms/ornament';
import { dailyPrompt } from '@/lib/daily-prompt';

const DURATIONS = [5, 15, 30] as const;

const fmt = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Publiczne „Rysunek dnia”: temat + ograniczenie z daty, z timerem. */
export default function TodayPage() {
  const { t, language } = useI18n();
  const { user } = useSession();
  const [today, setToday] = useState<Date | null>(null);
  const [mins, setMins] = useState<number>(15);
  const [left, setLeft] = useState(15 * 60);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const endRef = useRef(0);

  // `new Date()` dopiero po montowaniu — SSR nie zamraża dnia.
  useEffect(() => setToday(new Date()), []);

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

  // Web Share na telefonach; gdzie go brak — kopiujemy tekst do schowka.
  async function share() {
    if (!p) return;
    const text = `${t('today.eyebrow')}: ${p.subject} — ${p.twist}`;
    const url = `${location.origin}/today`;
    try {
      if (navigator.share) await navigator.share({ title: 'Atelier OS', text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* anulowane przez użytkownika */
    }
  }

  const p = today ? dailyPrompt(today, language === 'pl' ? 'pl' : 'en') : null;
  const done = left === 0;

  return (
    <div className="mx-auto max-w-2xl space-y-10 text-center">
      <header className="space-y-4">
        <p className="eyebrow mx-auto">
          {t('today.eyebrow')}
          {today &&
            ` · ${today.toLocaleDateString(language === 'pl' ? 'pl-PL' : 'en-US', {
              day: 'numeric',
              month: 'long',
            })}`}
        </p>
        <h1 className="display-serif min-h-[1.2em] text-4xl text-ink sm:text-6xl">
          {p?.subject ?? '\u00a0'}
        </h1>
        {p && (
          <p className="mx-auto max-w-md font-serif text-lg italic leading-snug text-accent">
            {p.twist}
          </p>
        )}
      </header>

      <section className="paper-section space-y-5 rounded-3xl border border-line p-6 sm:p-8">
        <div className="flex justify-center gap-2" role="group" aria-label={t('today.length')}>
          {DURATIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => pick(m)}
              aria-pressed={mins === m}
              className={`rounded-full border px-4 py-1.5 font-mono text-xs transition ${
                mins === m ? 'border-primary bg-primary/15 text-ink' : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              {m} min
            </button>
          ))}
        </div>

        <div
          className="font-mono text-6xl tabular-nums text-ink sm:text-7xl"
          role="timer"
          aria-live="off"
        >
          {fmt(left)}
        </div>

        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={toggle}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-white transition hover:opacity-90"
          >
            {running ? <Pause size={16} /> : <Play size={16} />}
            {running ? t('today.pause') : t('today.start')}
          </button>
          <button
            type="button"
            onClick={() => pick(mins)}
            aria-label={t('today.reset')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line text-ink-muted hover:text-ink"
          >
            <RotateCcw size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={share}
          className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[11px] text-ink-muted hover:text-ink"
        >
          <Share2 size={12} />
          {copied ? t('today.copied') : t('today.share')}
        </button>

        {done && (
          <p role="status" className="font-serif text-xl text-ink">
            {t('today.done')}
          </p>
        )}
      </section>

      <Ornament>✦</Ornament>

      <section className="space-y-3">
        <p className="text-sm leading-relaxed text-ink-muted">
          {user ? t('today.bodyMember') : t('today.bodyGuest')}
        </p>
        <Link
          href={user ? '/practice' : '/register'}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-6 py-2.5 text-sm text-ink transition hover:bg-surface-2"
        >
          {user ? t('today.ctaMember') : t('today.ctaGuest')}
          <ArrowRight size={14} />
        </Link>
      </section>
    </div>
  );
}
