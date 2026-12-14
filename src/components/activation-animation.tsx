'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/lib/i18n/context';

export function ActivationAnimation({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const { t } = useI18n();
  const [fading, setFading] = useState(false);
  // Bramka „mounted" — `createPortal(…, document.body)` wymaga `document`
  // i `document.body`, których nie ma w SSR. Przed pierwszym efektem
  // zwracamy `null`, więc hydracja nie wybucha.
  const [mounted, setMounted] = useState(false);
  const completeRef = useRef(onComplete);
  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    setMounted(true);
    const t1 = setTimeout(() => setFading(true), 2100);
    const t2 = setTimeout(() => completeRef.current(), 2800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!mounted) return null;

  /*
   * PORTAL DO `document.body` — powód: overlay siedzi w drzewie pod
   * `.page-transition` (app/template.tsx), które ma `transform`. Zgodnie
   * ze specyfikacją CSS ten `transform` tworzy „containing block" dla
   * potomków z `position: fixed` — więc bez portalu `fixed inset-0`
   * liczył się względem `<main>` (`max-w-5xl`), a nie viewportu.
   * `createPortal(…, document.body)` renderuje overlay pod `<body>`,
   * gdzie nie ma `transform`, więc `fixed inset-0` znowu znaczy
   * „względem viewportu".
   */
  return createPortal(
    <div
      aria-hidden
      className="mentor-wake fixed inset-0 z-[300] flex items-center justify-center overflow-hidden transition-opacity duration-700"
      style={{
        background:
          'radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--c-primary) 12%, transparent), transparent 60%), var(--c-canvas)',
        opacity: fading ? 0 : 1,
        pointerEvents: 'none',
      }}
    >
      {/* Tusz: odręczny krąg rysuje się sam, a po nim rozchodzi się falą. */}
      <svg
        viewBox="0 0 200 200"
        className="absolute h-[min(62vmin,420px)] w-[min(62vmin,420px)]"
        fill="none"
        strokeLinecap="round"
      >
        <path
          pathLength={1}
          d="M100 14c52 -2 88 36 86 88c-2 50 -38 86 -90 84c-50 -2 -84 -38 -82 -88c2 -46 34 -82 86 -84c14 -1 26 3 36 9"
          stroke="var(--c-primary)"
          strokeWidth={3}
          className="mentor-wake-ring"
        />
        <path
          pathLength={1}
          d="M100 30c42 -1 70 28 68 70c-2 40 -30 68 -72 66c-40 -2 -66 -30 -64 -70c1 -36 26 -64 62 -66"
          stroke="var(--c-accent)"
          strokeWidth={1.5}
          opacity={0.7}
          className="mentor-wake-ring mentor-wake-ring-2"
        />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <line
            key={i}
            x1={100}
            y1={4}
            x2={100}
            y2={-6}
            stroke="var(--c-accent)"
            strokeWidth={2}
            className="mentor-wake-spark"
            style={{ transform: `rotate(${i * 45}deg)`, transformOrigin: '100px 100px', animationDelay: `${1.05 + i * 0.03}s` }}
          />
        ))}
      </svg>

      <div className="relative flex flex-col items-center">
        <span className="mentor-wake-dot" />
        <div
          className="mentor-wake-word font-serif text-5xl tracking-tight"
          style={{ color: 'var(--c-ink)' }}
        >
          AtelierOS
        </div>
        <div
          className="mentor-wake-sub mt-3 font-mono text-[11px] uppercase tracking-[0.5em]"
          style={{ color: 'var(--c-ink-muted)' }}
        >
          {t('anim.activation')}
        </div>
      </div>
    </div>,
    document.body
  );
}
