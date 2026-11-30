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
        background:
          'radial-gradient(circle at 50% 45%, var(--c-canvas), color-mix(in srgb, var(--c-canvas) 85%, black 15%))',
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
              width: '70vmin',
              height: '70vmin',
              borderColor:
                i % 2 === 0 ? 'var(--c-primary)' : 'var(--c-accent)',
              opacity: 0,
              animation: `atelierRingIn 1.8s ease-in ${i * 0.16}s forwards`,
            }}
          />
        ))}
        <span
          className="h-4 w-4 rounded-full"
          style={{
            background: 'var(--c-accent)',
            boxShadow:
              '0 0 60px 20px var(--c-primary), 0 0 140px 40px var(--c-accent)',
            animation: 'atelierCoreDown 1.8s ease-in forwards',
          }}
        />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div
          className="font-serif text-4xl tracking-tight"
          style={{
            color: 'var(--c-ink)',
            textShadow: '0 0 30px var(--c-primary)',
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
