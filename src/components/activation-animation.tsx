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
        background:
          'radial-gradient(circle at 50% 45%, rgba(20,16,12,0.99), rgba(3,2,1,1))',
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
              animation: `atelierRing 2.4s ease-out ${i * 0.25}s forwards`,
            }}
          />
        ))}
        <span
          className="h-4 w-4 rounded-full"
          style={{
            background: 'var(--c-accent)',
            boxShadow:
              '0 0 60px 20px var(--c-primary), 0 0 140px 40px var(--c-accent)',
            animation: 'atelierCore 2.4s ease-in-out forwards',
          }}
        />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div
          className="font-serif text-4xl tracking-tight"
          style={{
            color: 'var(--c-ink)',
            textShadow: '0 0 30px var(--c-primary)',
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
