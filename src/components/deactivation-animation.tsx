'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';

export function DeactivationAnimation({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const { t } = useI18n();
  const [fading, setFading] = useState(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    const t1 = setTimeout(() => setFading(true), 1600);
    const t2 = setTimeout(() => completeRef.current(), 2100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[300] flex items-center justify-center transition-opacity duration-500"
      style={{
        // Wcześniej: `color-mix(in srgb, var(--c-canvas) 85%, black 15%)`
        // na zewnętrznej krawędzi radial-gradientu — na jasnym motywie
        // ta domieszka 15 % czerni rysowała ciemniejszą „ramkę" wokół
        // ekranu. Teraz baza to czysty `--c-canvas`.
        background:
          'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c-primary) 8%, var(--c-canvas)), var(--c-canvas))',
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
              // To samo wyśrodkowanie i limit rozmiaru co w animacji
              // aktywacji.
              inset: 0,
              margin: 'auto',
              width: 'min(60vmin, 520px)',
              height: 'min(60vmin, 520px)',
              // Subtelniejsza obwódka — pełne kolory motywu na jasnym tle
              // rysowały zbyt ciężkie kręgi.
              borderColor:
                i % 2 === 0
                  ? 'color-mix(in srgb, var(--c-primary) 60%, transparent)'
                  : 'color-mix(in srgb, var(--c-accent) 60%, transparent)',
              opacity: 0,
              animation: `atelierRingIn 1.8s ease-in ${i * 0.16}s forwards`,
            }}
          />
        ))}
        <span
          className="h-4 w-4 rounded-full"
          style={{
            background: 'var(--c-accent)',
            // Zmniejszony, półprzezroczysty glow — to samo uzasadnienie
            // co w activation-animation.tsx.
            boxShadow:
              '0 0 24px 4px color-mix(in srgb, var(--c-accent) 55%, transparent), 0 0 60px 16px color-mix(in srgb, var(--c-primary) 30%, transparent)',
            animation: 'atelierCoreDown 1.8s ease-in forwards',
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
            animation: 'atelierFadeDown 1.6s ease-in 0.2s both',
          }}
        >
          AtelierOS
        </div>
        <div
          className="mt-3 font-mono text-[11px] uppercase tracking-[0.5em]"
          style={{
            color: 'var(--c-ink-muted)',
            animation: 'atelierFadeDown 1.6s ease-in 0.4s both',
          }}
        >
          {t('anim.deactivation')}
        </div>
      </div>
    </div>
  );
}
