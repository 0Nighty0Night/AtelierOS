'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/lib/i18n/context';

import { playScene } from './mentor-scene';

export function DayCinema({
  mode,
  onComplete,
}: {
  mode: 'on' | 'off';
  onComplete: () => void;
}) {
  const { t } = useI18n();
  const complete = useRef(onComplete);
  useEffect(() => {
    complete.current = onComplete;
  }, [onComplete]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const duration = mode === 'on' ? 3200 : 2400;
  useEffect(() => {
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const timer = setTimeout(
      () => complete.current(),
      reduced ? 650 : duration
    );
    const stop =
      !reduced && canvas.current
        ? playScene(canvas.current, mode === 'off', duration)
        : undefined;
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [duration, mode]);

  // Keep the viewport independent of transformed page containers.
  return typeof document !== 'undefined'
    ? createPortal(
        <div
          key={mode}
          className={`cine cine-${mode}`}
          role="status"
          style={{ animationDuration: duration + 'ms' }}
        >
          <canvas ref={canvas} aria-hidden />
          <div className="cine-title">
            <div className="cine-word font-serif">AtelierOS</div>
            <div className="cine-sub font-mono">
              {t(mode === 'on' ? 'anim.activation' : 'anim.deactivation')}
            </div>
          </div>
        </div>,
        document.body
      )
    : null;
}
