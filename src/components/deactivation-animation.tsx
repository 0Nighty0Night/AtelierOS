'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/lib/i18n/context';

export function DeactivationAnimation({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const { t } = useI18n();
  const [fading, setFading] = useState(false);
  // Zob. komentarz w `activation-animation.tsx` — bramka `mounted` chroni
  // przed wywołaniem `createPortal(…, document.body)` na serwerze.
  const [mounted, setMounted] = useState(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    setMounted(true);
    const t1 = setTimeout(() => setFading(true), 1600);
    const t2 = setTimeout(() => completeRef.current(), 2100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!mounted) return null;

  // Portal do `document.body` — ten sam powód co w `activation-animation.tsx`:
  // `.page-transition` (app/template.tsx + components/page-transition.tsx)
  // ma `transform`, który staje się containing blockiem dla `fixed`, więc
  // bez portalu overlay liczył się względem `<main>`, a nie viewportu.
  return createPortal(
    <div
      aria-hidden
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-hidden transition-opacity duration-500"
      style={{
        // Tło ujednolicone z `activation-animation.tsx`: dwuwarstwowe
        // (`radial-gradient(...transparent 55%) + var(--c-canvas)`) zamiast
        // pojedynczego gradientu z domieszką `--c-primary`.
        background:
          'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c-primary) 8%, transparent), transparent 55%), var(--c-canvas)',
        opacity: fading ? 0 : 1,
        pointerEvents: 'none',
      }}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="absolute rounded-full border"
          style={{
            inset: 0,
            margin: 'auto',
            // `100vmax` — patrz komentarz w `activation-animation.tsx`.
            // Wcześniejsze `150vmax` w połączeniu ze startową klatką
            // `atelierRingIn` `scale(2.6)` dawało pierścień o średnicy
            // 390vmax, czyli dwa i pół ekranu poza kadrem. Peak opacity
            // (20 %) wypadał, gdy jeszcze tam był — widoczne było tylko
            // ostatnie ~30 % animacji. Po zmianie klatki (`scale(1.1)` na
            // starcie) i bazy na `100vmax` cały proces zwężania jest
            // widoczny od pierwszej klatki do końca.
            width: '100vmax',
            height: '100vmax',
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
      {/* Core — `relative`, żeby malował się NA pierścieniach. */}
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
    </div>,
    document.body
  );
}
