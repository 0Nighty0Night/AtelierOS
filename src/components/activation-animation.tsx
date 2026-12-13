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
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-hidden transition-opacity duration-700"
      style={{
        // Tło oparte na SAMYM `--c-canvas` + subtelna ciepła poświata.
        background:
          'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c-primary) 10%, transparent), transparent 55%), var(--c-canvas)',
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
            // BAZA `min(70vmin, 520px)` — oryginalna wartość. To klucz do
            // efektu „jak na początku”: na desktopie 1920 × 1080 baza to
            // 520 px (cap aktywny), więc największa średnica pierścienia
            // podczas animacji (scale 2.5) to 1300 px — pełne kółko MIEŚCI
            // się w kadrze i widać je przez całą animację, a nie tylko
            // fragment łuku. Na telefonie 390 × 844 vmin = 390, więc
            // 70vmin = 273 px — proporcjonalnie mniejsze.
            //
            // Wcześniejsze próby z jedną dużą bazą (`100vmax`, `150vmax`)
            // dawały na starcie pierścień większy niż ekran, przez co
            // zamiast kółka było widać łuk przelatujący przez kadr —
            // wrażenie „mało widoczne" + „za szybko".
            width: 'min(70vmin, 520px)',
            height: 'min(70vmin, 520px)',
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
      {/*
        Core — `relative`, żeby malował się PO pierścieniach (ma pozycjonowanie).
      */}
      <span
        className="relative h-4 w-4 rounded-full"
        style={{
          background: 'var(--c-accent)',
          // Zmniejszony, półprzezroczysty glow — poprzednia wersja miała
          // pełny `--c-primary`/`--c-accent` w `box-shadow`, co na jasnych
          // motywach dawało ciemną plamę wypełniającą większość ekranu.
          boxShadow:
            '0 0 24px 4px color-mix(in srgb, var(--c-accent) 55%, transparent), 0 0 60px 16px color-mix(in srgb, var(--c-primary) 30%, transparent)',
          animation: 'atelierCore 2.4s ease-in-out forwards',
        }}
      />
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
    </div>,
    document.body
  );
}
