'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';
import { type StreakResult } from '@/lib/practice-streak';

/**
 * Widget „seria dni jako ciągła linia" (#20).
 *
 * Rysuje jedną falę SVG na każdy dzień aktywnej serii — „rysowana linia,
 * której każdy odcinek to jeden dzień praktyki". Przerwa zostawia krótki
 * „urwany fragment" (stan pusty / seria zerwana).
 *
 * Animacja wejścia: `stroke-dasharray` + `stroke-dashoffset` od `len` do
 * `0` (efekt „dorysowywania"). Respektuje `prefers-reduced-motion` —
 * wtedy linia jest od razu pełna, bez animacji.
 *
 * Kolor linii: `currentColor` (dziedziczy z `className` rodzica — jak
 * `<SketchUnderline>`). Aktywna seria = `text-primary`, pusta =
 * `text-ink-muted`.
 *
 * Etykiety używają wyłącznie ISTNIEJĄCYCH kluczy słownika
 * (`stats.streak` = „Seria dni" / „Day streak", `stats.streakStart` =
 * „zacznij serię"). Dzięki temu nie duplikujemy stringów z profilu
 * i nie wprowadzamy nowych kluczy tylko po to, by odmienić liczbę
 * pojedynczą — „5 · Seria dni" czyta się naturalnie w obu językach.
 * `best` nie jest wyświetlany (jest w `StreakResult`, gotowy pod
 * przyszły UI), żeby nie wprowadzać klucza „best" wyłącznie dla ozdoby.
 */

const SVG_HEIGHT = 44;
const SEGMENT_WIDTH = 28;
const MAX_SEGMENTS = 20;
const START_X = 4;

/** Fala: jedna pełna „górka" na jeden dzień. */
function wavePath(segments: number): string {
  const midY = SVG_HEIGHT / 2;
  const peakY = 8;
  let d = `M ${START_X} ${midY}`;
  for (let i = 0; i < segments; i++) {
    const x0 = START_X + i * SEGMENT_WIDTH;
    const xMid = x0 + SEGMENT_WIDTH / 2;
    const x1 = x0 + SEGMENT_WIDTH;
    d += ` Q ${xMid} ${peakY}, ${x1} ${midY}`;
  }
  return d;
}

/** Krótki „urwany" fragment — dla stanu pustego / przerwanego. */
function brokenPath(): string {
  const midY = SVG_HEIGHT / 2;
  return `M ${START_X} ${midY} Q ${START_X + 12} 10, ${START_X + 24} ${midY}`;
}

interface StreakLinesProps {
  streak: StreakResult;
}

export function StreakLines({ streak }: StreakLinesProps) {
  const { t } = useI18n();
  const { current } = streak;
  const empty = current === 0;

  const shown = Math.min(current, MAX_SEGMENTS);
  const path = empty ? brokenPath() : wavePath(shown);
  const totalWidth = empty
    ? START_X + 30
    : START_X + shown * SEGMENT_WIDTH + 8;

  const pathRef = useRef<SVGPathElement>(null);
  const [pathLength, setPathLength] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // `matchMedia` jest tylko w przeglądarce — SSR nie ma `window`.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Mierzymy długość ścieżki PRZED pierwszą klatką (useLayoutEffect),
  // żeby `strokeDasharray` nie błysnął jako `undefined` i linia nie mrugła.
  // Ponowny pomiar przy zmianie `current` — inna liczba fali = inna długość.
  useLayoutEffect(() => {
    if (!pathRef.current) return;
    const len = pathRef.current.getTotalLength();
    setPathLength(len);
    setDrawn(false);
    if (reducedMotion) {
      setDrawn(true);
      return;
    }
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, [current, reducedMotion]);

  const dashOffset =
    reducedMotion || drawn ? 0 : pathLength > 0 ? pathLength : 0;

  return (
    <div className="flex flex-col gap-3">
      <svg
        viewBox={`0 0 ${totalWidth} ${SVG_HEIGHT}`}
        preserveAspectRatio="xMinYMid meet"
        width="100%"
        height={SVG_HEIGHT}
        role="img"
        aria-label={t('stats.streak')}
        className={empty ? 'text-ink-muted/50' : 'text-primary'}
      >
        <path
          ref={pathRef}
          d={path}
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          style={{
            strokeDasharray: pathLength > 0 ? pathLength : undefined,
            strokeDashoffset: dashOffset,
            transition: reducedMotion
              ? undefined
              : 'stroke-dashoffset 1200ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </svg>
      <div className="flex items-baseline gap-2">
        <span className="display-serif text-3xl leading-none text-ink">
          {current}
        </span>
        <span className="text-sm text-ink-muted">
          {empty ? t('stats.streakStart') : t('stats.streak')}
        </span>
      </div>
    </div>
  );
}
