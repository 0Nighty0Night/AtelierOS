'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

/** Radar sześciu umiejętności (ilustracja, nie dane). */
function RadarArt() {
  const pts = [0.85, 0.6, 0.75, 0.5, 0.9, 0.65];
  const at = (r: number, i: number) => {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    return `${100 + Math.cos(a) * r * 80},${100 + Math.sin(a) * r * 80}`;
  };
  return (
    <svg viewBox="0 0 200 200" className="w-full max-w-[280px]" aria-hidden>
      {[1, 0.66, 0.33].map((r) => (
        <polygon
          key={r}
          points={pts.map((_, i) => at(r, i)).join(' ')}
          fill="none"
          stroke="var(--c-line)"
        />
      ))}
      {pts.map((_, i) => (
        <line
          key={i}
          x1="100"
          y1="100"
          x2={at(1, i).split(',')[0]}
          y2={at(1, i).split(',')[1]}
          stroke="var(--c-line)"
        />
      ))}
      <polygon
        points={pts.map((p, i) => at(p, i)).join(' ')}
        fill="var(--c-accent)"
        fillOpacity=".18"
        stroke="var(--c-accent)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {pts.map((p, i) => (
        <circle
          key={i}
          cx={at(p, i).split(',')[0]}
          cy={at(p, i).split(',')[1]}
          r="3"
          fill="var(--c-accent)"
        />
      ))}
    </svg>
  );
}

/** Kropki serii dni. */
function StreakArt() {
  const done = [1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1];
  return (
    <div className="flex max-w-[280px] flex-wrap gap-2.5" aria-hidden>
      {done.map((d, i) => (
        <span
          key={i}
          className={`h-7 w-7 rounded-full border ${d ? 'border-accent bg-accent/80' : 'border-line'}`}
        />
      ))}
    </div>
  );
}

/** Szkic oceny: kartka z kilkoma liniami notatek. */
function NoteArt() {
  return (
    <svg viewBox="0 0 240 150" className="w-full max-w-[300px]" aria-hidden>
      <rect
        x="6"
        y="6"
        width="228"
        height="138"
        rx="10"
        fill="var(--c-surface)"
        stroke="var(--c-line)"
      />
      <circle
        cx="30"
        cy="32"
        r="10"
        fill="none"
        stroke="var(--c-accent)"
        strokeWidth="1.5"
      />
      {[52, 72, 92, 112].map((y, i) => (
        <path
          key={y}
          d={`M24 ${y} q ${40 + i * 6} -6 ${130 - i * 24} 0`}
          stroke="var(--c-ink-muted)"
          strokeOpacity=".5"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      ))}
      <path
        d="M52 30 h60"
        stroke="var(--c-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M188 112 l8 8 l16 -18"
        stroke="var(--c-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

/** Mini galeria: nieregularne ramki. */
function GalleryArt() {
  const frames = ['h-24 w-20', 'h-32 w-24', 'h-20 w-28', 'h-28 w-20'];
  return (
    <div className="flex max-w-[300px] flex-wrap items-end gap-3" aria-hidden>
      {frames.map((c, i) => (
        <span
          key={i}
          className={`${c} rounded-sm border border-line bg-surface-2`}
          style={{ transform: `rotate(${(i - 1.5) * 1.6}deg)` }}
        />
      ))}
    </div>
  );
}

const ROWS: ReadonlyArray<{
  t: TranslationKey;
  b: TranslationKey;
  art: ReactNode;
}> = [
  { t: 'landing.f1t', b: 'landing.f1b', art: <RadarArt /> },
  { t: 'landing.f2t', b: 'landing.f2b', art: <StreakArt /> },
  { t: 'landing.f3t', b: 'landing.f3b', art: <NoteArt /> },
  { t: 'landing.f5t', b: 'landing.f5b', art: <GalleryArt /> },
];

/** Funkcje jako naprzemienne wiersze redakcyjne (tekst + rysunkowa ilustracja). */
export function LandingFeatures() {
  const { t } = useI18n();
  return (
    <section>
      <div className="max-w-2xl space-y-3">
        <p className="eyebrow">{t('landing.featEyebrow')}</p>
        <h2 className="font-serif text-3xl tracking-tight text-ink sm:text-5xl">
          {t('landing.featTitle')}
        </h2>
      </div>
      <div className="mt-10 divide-y divide-line border-y border-line">
        {ROWS.map((r, i) => (
          <article
            key={r.t}
            className="grid items-center gap-6 py-10 md:grid-cols-2 md:gap-14 md:py-14"
          >
            <div className={i % 2 ? 'md:order-2' : ''}>
              <span className="font-mono text-[11px] tracking-[.2em] text-accent">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-4xl">
                {t(r.t)}
              </h3>
              <p className="mt-3 max-w-md text-base leading-relaxed text-ink-muted">
                {t(r.b)}
              </p>
            </div>
            <div
              className={`flex ${i % 2 ? 'md:order-1 md:justify-start' : 'md:justify-end'}`}
              title={t('lpx.eg')}
            >
              {r.art}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
