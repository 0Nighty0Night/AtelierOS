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
      // `overflow-hidden` — na początku animacji (`atelierRingIn`
      // `scale(2.6)`) pierścienie są WIĘKSZE niż viewport. Dzięki temu
      // są symetrycznie przycinane na wszystkich krawędziach, a nie
      // renderowane jako jeden wielki pas po jednej stronie ekranu.
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-hidden transition-opacity duration-500"
      style={{
        // Tło ujednolicone z `activation-animation.tsx`: dwuwarstwowe
        // (`radial-gradient(...transparent 55%) + var(--c-canvas)`) zamiast
        // pojedynczego gradientu `color-mix(primary 8%, canvas) → canvas`.
        // Różnica w renderowaniu tła między animacjami bywa źródłem
        // artefaktów widocznych tylko na jednej z nich.
        background:
          'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c-primary) 8%, transparent), transparent 55%), var(--c-canvas)',
        opacity: fading ? 0 : 1,
        pointerEvents: 'none',
      }}
    >
      {/*
        Pierścienie jako BEZPOŚREDNIE dzieci pełnoekranowego kontenera —
        to samo uzasadnienie co w `activation-animation.tsx`. Wcześniej
        siedziały w 16-px wrapperze i z powodu ujemnego zapasu miejsca
        `margin: auto` startowały z jego lewego górnego narożnika,
        „wylewając się" w prawy dolny róg.
      */}
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="absolute rounded-full border"
          style={{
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
            animation: `atelierRingIn 1.8s ease-in ${i * 0.16}s forwards`,
          }}
        />
      ))}
      {/*
        Core — `relative`, żeby malował się NA pierścieniach. Zob. komentarz
        w `activation-animation.tsx`.
      */}
      <span
        className="relative h-4 w-4 rounded-full"
        style={{
          background: 'var(--c-accent)',
          // Zmniejszony, półprzezroczysty glow — to samo uzasadnienie
          // co w activation-animation.tsx.
          boxShadow:
            '0 0 24px 4px color-mix(in srgb, var(--c-accent) 55%, transparent), 0 0 60px 16px color-mix(in srgb, var(--c-primary) 30%, transparent)',
          animation: 'atelierCoreDown 1.8s ease-in forwards',
        }}
      />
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
