'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Pause, Play, RotateCcw, Share2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { PromptHistory } from './prompt-history';
import { dailyPrompt, promptDate } from '@/lib/daily-prompt';
import { promptArt } from '@/lib/prompt-art';
import '../works.css';

const DURATIONS = [5, 15, 30] as const;
/** Ways painters look at a reference before drawing it. */
const VIEWS = ['color', 'tones', 'grid', 'flip'] as const;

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
  const [view, setView] = useState<(typeof VIEWS)[number]>('color');
  const art = promptArt(day);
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
    <div className="works td text-ink">
      <nav className="td-nav">
        <Link href={day === today ? '/' : '/today'}>
          <ArrowRight aria-hidden size={15} className="rotate-180" />
          {t(day === today ? 'today.home' : 'today.current')}
        </Link>
        <a href="#history">{t('today.archive')}</a>
      </nav>
      <div
        className="td-stage"
        style={{ '--r': art.w / art.h } as CSSProperties}
      >
        <header className="td-title">
          <p className="works-tag">
            {t('lpx.promptTag')} · <time dateTime={date}>{label}</time>
          </p>
          <h1>{p.subject}</h1>
          <button type="button" onClick={share} className="td-share">
            <Share2 size={16} aria-hidden />
            <span aria-live="polite">
              {t(copied ? 'today.copied' : 'today.sharePrompt')}
            </span>
          </button>
        </header>
        <div className="td-rule">
          <p className="works-tag">{t('today.rule')}</p>
          <p>{p.twist}</p>
        </div>
        <figure className="td-art">
          <div className="td-picture" data-view={view}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={art.src}
              width={art.w}
              height={art.h}
              alt={`${art.title}, ${art.artist ?? t('today.unknown')}, ${art.year}`}
              fetchPriority="high"
            />
          </div>
          <figcaption>
            <span>
              {art.artist ?? t('today.unknown')},{' '}
              <a href={art.url} target="_blank" rel="noreferrer">
                <cite>{art.title}</cite>
              </a>
              , {art.year}. {art.source}
            </span>
            <span
              className="td-views"
              role="group"
              aria-label={t('today.views')}
            >
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  title={t(`today.view.${v}Hint`)}
                >
                  {t(`today.view.${v}`)}
                </button>
              ))}
            </span>
          </figcaption>
        </figure>
        <section className="td-clock" data-running={running || undefined}>
          <div className="td-dial">
            <svg aria-hidden viewBox="0 0 200 200">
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
            <span role="timer">{fmt(left)}</span>
          </div>
          <div className="td-controls">
            <div
              className="td-lengths"
              role="group"
              aria-label={t('today.length')}
            >
              {DURATIONS.map((m) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={mins === m}
                  onClick={() => pick(m)}
                >
                  {m} min
                </button>
              ))}
            </div>
            <div className="td-run">
              <button type="button" onClick={toggle} className="works-cta">
                {running ? <Pause size={16} /> : <Play size={16} />}
                {t(running ? 'today.pause' : 'today.start')}
              </button>
              <button
                type="button"
                onClick={() => pick(mins)}
                aria-label={t('today.reset')}
                title={t('today.reset')}
                className="works-round"
              >
                <RotateCcw size={16} />
              </button>
            </div>
            {left === 0 && <p role="status">{t('today.done')}</p>}
          </div>
        </section>
      </div>
      <PromptHistory today={today} day={day} />
      <section className="td-end">
        <p>{t(user ? 'today.bodyMember' : 'today.guest')}</p>
        <Link
          href={user ? '/practice' : '/register?next=/practice'}
          className="works-cta"
        >
          {t(user ? 'today.ctaMember' : 'today.ctaGuest')}
          <ArrowRight size={16} />
        </Link>
        {!user && (
          <Link href="/showcase" className="works-link">
            {t('landing.browseShowcase')}
          </Link>
        )}
      </section>
    </div>
  );
}
