'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';

export function ActivationAnimation({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const { t } = useI18n();
  const [fading, setFading] = useState(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    const t1 = setTimeout(() => setFading(true), 2100);
    const t2 = setTimeout(() => completeRef.current(), 2800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[300] flex items-center justify-center transition-opacity duration-700"
      style={{
        // Tło oparte na SAMYM `--c-canvas` + subtelna ciepła poświata.
        // Wcześniejszy gradient `var(--c-surface) → var(--c-canvas)` na
        // jasnych motywach robił z środka ekranu ciemną plamę.
        background:
          'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c-primary) 10%, transparent), transparent 55%), var(--c-canvas)',
        opacity: fading ? 0 : 1,
        pointerEvents: 'none',
      }}
    >
      <div className="relative flex items-center justify-center">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="absolute rounded-full border"
            style={{
              // `inset: 0` + `margin: auto` centruje absolutnie
              // pozycjonowany element w kontenerze.
              inset: 0,
              margin: 'auto',
              width: 'min(60vmin, 520px)',
              height: 'min(60vmin, 520px)',
              // 60 % krycia — pełne kolory motywu na jasnym tle rysują
              // zbyt ciężkie, ciemne kręgi.
              borderColor:
                i % 2 === 0
                  ? 'color-mix(in srgb, var(--c-primary) 60%, transparent)'
                  : 'color-mix(in srgb, var(--c-accent) 60%, transparent)',
              opacity: 0,
              animation: `atelierRing 2.4s ease-out ${i * 0.25}s forwards`,
            }}
          />
        ))}
        <span
          className="h-4 w-4 rounded-full"
          style={{
            background: 'var(--c-accent)',
            // Poprzednio `0 0 140px 40px var(--c-accent)` przy `scale(1.4)`
            // tworzyło solidną plamę o promieniu ~330 px — na jasnym
            // motywie widoczną jako ciemny prostokąt wypełniający
            // większość ekranu. Teraz glow jest mniejszy, półprzezroczysty.
            boxShadow:
              '0 0 24px 4px color-mix(in srgb, var(--c-accent) 55%, transparent), 0 0 60px 16px color-mix(in srgb, var(--c-primary) 30%, transparent)',
            animation: 'atelierCore 2.4s ease-in-out forwards',
          }}
        />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div
          className="font-serif text-4xl tracking-tight"
          style={{
            color: 'var(--c-ink)',
            textShadow:
              '0 0 30px color-mix(in srgb, var(--c-primary) 60%, transparent)',
            animation: 'atelierFadeUp 1.4s ease-out 0.4s both',
          }}
        >
          AtelierOS
        </div>
        <div
          className="mt-3 font-mono text-[11px] uppercase tracking-[0.5em]"
          style={{
            color: 'var(--c-ink-muted)',
            animation: 'atelierFadeUp 1.4s ease-out 0.7s both',
          }}
        >
          {t('anim.activation')}
        </div>
      </div>
    </div>
  );
}
