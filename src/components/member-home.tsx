'use client';

import './member-home.css';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Pencil } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { dailyPrompt } from '@/lib/daily-prompt';
import type { WorkspaceMode } from '@/lib/workspace';

function CopyPrompt({ text }: { text: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex min-h-11 items-center gap-2 px-1 text-sm hover:underline"
    >
      {copied ? <Check size={15} /> : <Copy size={15} />}
      <span aria-live="polite">
        {t(copied ? 'home.promptCopied' : 'home.promptCopy')}
      </span>
    </button>
  );
}

export function MemberHome({ mode }: { mode: WorkspaceMode }) {
  const { language, t } = useI18n();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const id = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const { subject, twist, n } = dailyPrompt(now, language);
  const hour = now.getHours();
  const greeting =
    hour < 12
      ? 'home.greetingMorning'
      : hour < 17
        ? 'home.greetingAfternoon'
        : hour < 22
          ? 'home.greetingEvening'
          : 'home.greetingNight';
  const date = now.toLocaleDateString(language === 'pl' ? 'pl-PL' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const community = mode === 'community';
  const actions = [
    ['/practice', 'desk.journal'],
    ['/community/new', 'desk.post'],
    [community ? '/critique/new' : '/chat', 'desk.feedback'],
    ['/stats', 'desk.progress'],
  ] as const;
  const links = [
    ['/gallery', 'nav.gallery'],
    ['/community', 'nav.community'],
    [
      community ? '/critique' : '/chat',
      community ? 'nav.critique' : 'home.wall.chatTitle',
    ],
    ['/challenges', 'nav.challenges'],
    ['/settings', 'nav.settings'],
  ] as const;
  return (
    <div className="member-desk text-ink @container">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink/40 pb-4">
        <p className="font-serif text-3xl italic tracking-tight">
          {t(greeting)}.
        </p>
        <p className="font-mono text-xs uppercase tracking-wider">{date}</p>
      </header>
      <section className="desk-cover grid items-center gap-7 py-8 @2xl:grid-cols-[1fr_1.05fr] @2xl:py-12 @4xl:gap-12">
        <div className="min-w-0">
          <p className="flex items-center gap-3 font-mono text-xs uppercase tracking-[.15em]">
            <span aria-hidden className="h-px w-9 bg-accent" />
            {t('lpx.promptTag')}
          </p>
          <h1 className="mt-5 font-serif text-[clamp(2.85rem,7.5cqw,5rem)] font-medium leading-[.98] tracking-[-.04em] text-balance [overflow-wrap:anywhere]">
            {subject}
          </h1>
          <p className="mt-5 border-l-2 border-accent pl-4 font-serif text-2xl italic leading-tight @4xl:text-3xl">
            {twist}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link
              href="/today"
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-canvas hover:opacity-85"
            >
              <Pencil size={16} />
              {t('desk.draw')}
            </Link>
            <CopyPrompt key={n} text={subject + '\n' + twist} />
          </div>
          <Link
            href="/today#history"
            className="mt-2 inline-flex min-h-10 items-center gap-2 text-sm underline decoration-accent underline-offset-4"
          >
            {t('today.archive')}
            <ArrowRight size={14} />
          </Link>
        </div>
        <figure className="desk-print">
          <Image
            src="/landing/van-gogh-1887.webp"
            width={1100}
            height={1390}
            sizes="320px"
            alt={t('lph.alt')}
            className="w-full h-auto"
          />
          <figcaption className="pt-3 font-serif italic text-lg leading-tight">
            {t('lph.study')}
          </figcaption>
        </figure>
        <CyberLandscape />
        <figure className="desk-wave min-w-0">
          {/* The Met Open Access, JP1847. Public domain. */}
          <Image
            src="/landing/hokusai-jp1847.jpg"
            width={3859}
            height={2594}
            sizes="(max-width: 720px) 100vw, 500px"
            alt={t('desk.alt')}
            className="block h-auto w-full"
          />
          <figcaption className="mt-3 flex items-center justify-between gap-3">
            <a
              href="https://www.metmuseum.org/art/collection/search/45434"
              className="text-xs leading-relaxed hover:underline"
            >
              Katsushika Hokusai · <i>{t('desk.wave')}</i>
            </a>
            <div aria-hidden className="flex shrink-0 -space-x-1">
              {['#142f52', '#457592', '#8ba7a3', '#d5b882', '#b0472e'].map(
                (c) => (
                  <span
                    key={c}
                    className="size-4 rounded-full border border-canvas @lg:size-5"
                    style={{ backgroundColor: c }}
                  />
                )
              )}
            </div>
          </figcaption>
        </figure>
      </section>
      <nav
        aria-label={t('desk.studio')}
        className="grid grid-cols-2 border-y border-ink/40 @2xl:grid-cols-4"
      >
        {actions.map(([href, key], i) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col justify-between gap-4 border-line px-3 py-5 odd:border-r hover:bg-surface @max-2xl:[&:nth-child(-n+2)]:border-b @2xl:border-r @2xl:px-5 @2xl:last:border-r-0"
          >
            <span
              aria-hidden
              className="flex items-center justify-between font-mono text-xs text-accent"
            >
              0{i + 1}
              <ArrowUpRight
                size={18}
                className="text-ink motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
              />
            </span>
            <span className="font-serif text-2xl leading-none tracking-tight @4xl:text-3xl">
              {t(key)}
            </span>
          </Link>
        ))}
      </nav>
      <div className="grid gap-10 py-12 @2xl:grid-cols-[1fr_1.1fr] @2xl:gap-16">
        <section>
          <h2 className="mb-5 font-mono text-xs uppercase tracking-widest">
            {t('desk.studio')} · {t(`workspace.${mode}.name`)}
          </h2>
          {links.map(([href, key]) => (
            <Link
              className="flex items-center justify-between border-t border-line py-3 hover:underline"
              key={href}
              href={href}
            >
              {t(key)}
              <ArrowRight size={16} />
            </Link>
          ))}
        </section>
        <section className="paper-section self-start border-l-2 border-accent bg-surface p-6 @3xl:p-9">
          <h2 className="mb-5 font-mono text-xs uppercase tracking-widest">
            {t('home.notesEyebrow')}
          </h2>
          {([1, 2, 3] as const).map((i) => (
            <details
              key={i}
              className="border-t border-line py-3"
              open={i === (n % 3) + 1}
            >
              <summary className="cursor-pointer font-serif text-2xl italic">
                {t(`home.notes.item${i}Title`)}
              </summary>
              <p className="mt-3 text-sm leading-relaxed">
                {t(`home.notes.item${i}Body`)}
              </p>
            </details>
          ))}
        </section>
      </div>
      <details id="manifesto" className="border-t border-line py-5">
        <summary className="cursor-pointer text-sm">
          {t('home.heroCtaSecondary')}
        </summary>
        <p className="mt-4 max-w-2xl font-serif text-xl leading-relaxed">
          {t('home.manifestoBody')}
        </p>
      </details>
    </div>
  );
}

// A static vector landscape, drawn in the user's palette.
function CyberLandscape() {
  return (
    <svg
      className="desk-signal"
      aria-hidden="true"
      viewBox="0 0 480 320"
      fill="none"
    >
      <defs>
        <linearGradient id="desk-sky" x2="0" y2="1">
          <stop stopColor="var(--c-accent)" />
          <stop offset="1" stopColor="var(--c-primary)" />
        </linearGradient>
        <pattern
          id="desk-grid"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <path d="M32 0H0V32" stroke="var(--c-primary)" opacity=".32" />
        </pattern>
      </defs>
      <rect width="480" height="320" fill="url(#desk-grid)" />
      <circle cx="264" cy="142" r="104" fill="url(#desk-sky)" />
      <g stroke="var(--c-canvas)">
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            d={`M156 ${120 + i * 11}h215`}
            strokeWidth={1 + i * 0.7}
          />
        ))}
      </g>
      <path
        d="M0 126L90 203 151 174 223 222 312 165 354 183 433 102 480 149V320H0Z"
        fill="var(--c-canvas)"
      />
      <g stroke="var(--c-primary)" strokeWidth="1.5">
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            transform={`translate(0 ${i * 8})`}
            d="M0 126L90 203 151 174 223 222 312 165 354 183 433 102 480 149"
            opacity={1 - i * 0.06}
          />
        ))}
        <path d="M0 254H480V320H0" fill="var(--c-canvas)" />
        {Array.from({ length: 21 }, (_, i) => (
          <path key={i} d={`M${i * 24} 254l${(i - 10) * 38} 66`} />
        ))}
        <path d="M0 259H480M0 268H480M0 283H480M0 305H480" />
      </g>
      <path
        d="M2 32V2H32M448 2H478V32M2 288V318H32M448 318H478V288"
        stroke="var(--c-ink)"
        strokeWidth="4"
      />
    </svg>
  );
}
