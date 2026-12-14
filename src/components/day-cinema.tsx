'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/lib/i18n/context';

/**
 * Kinowy overlay włączenia / wyłączenia dnia (mentor). Jedna scena, dwa
 * kierunki: `on` rozświetla (poświata → flara → pierścienie → napis),
 * `off` robi to samo od końca i gaśnie do czerni.
 *
 * Portal do `document.body` — `.page-transition` ma `transform`, który
 * staje się containing blockiem dla `fixed` (overlay liczyłby się względem
 * `<main>`, nie viewportu).
 */
export function DayCinema({ mode, onComplete }: { mode: 'on' | 'off'; onComplete: () => void }) {
  const { t } = useI18n();
  const [fading, setFading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const completeRef = useRef(onComplete);
  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    setMounted(true);
    const fadeAt = mode === 'on' ? 2100 : 1600;
    const t1 = setTimeout(() => setFading(true), fadeAt);
    const t2 = setTimeout(() => completeRef.current(), fadeAt + (mode === 'on' ? 700 : 500));
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [mode]);

  if (!mounted) return null;

  return createPortal(
    <div
      aria-hidden
      className={`cine cine-${mode} fixed inset-0 z-[300] flex items-center justify-center overflow-hidden`}
      style={{ opacity: fading ? 0 : 1, transition: `opacity ${mode === 'on' ? 700 : 500}ms ease`, pointerEvents: 'none' }}
    >
      <div className="cine-bg" />
      <div className="cine-bar cine-bar-top" />
      <div className="cine-bar cine-bar-bottom" />
      <div className="cine-bloom" />
      {[0, 1, 2].map((i) => (
        <span key={i} className="cine-ring" style={{ animationDelay: `${i * (mode === 'on' ? 0.28 : 0.18)}s` }} />
      ))}
      <div className="cine-flare" />
      <div className="relative flex flex-col items-center">
        <div className="cine-word font-serif text-5xl sm:text-6xl">AtelierOS</div>
        <div className="cine-sub mt-4 font-mono text-[11px] uppercase tracking-[0.5em]">
          {t(mode === 'on' ? 'anim.activation' : 'anim.deactivation')}
        </div>
      </div>
    </div>,
    document.body
  );
}
