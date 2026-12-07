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
  // zwracamy `null`, więc hydracja nie wybucha. W praktyce to jeden render
  // opóźnienia, niewidoczny, bo komponent montuje się dopiero po kliknięciu
  // „aktywuj mentora" — na długo po hydracji.
  const [mounted, setMounted] = useState(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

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
   * PORTAL DO `document.body` — powód:
   *
   * Overlay siedzi w drzewie Reacta pod `AuthGate` → `<main>` →
   * `.page-transition` (patrz `app/template.tsx` + `page-transition.tsx`
   * + `globals.css`). `.page-transition` ma `transform: translate3d(...)`,
   * co — zgodnie ze specyfikacją CSS — tworzy tzw. „containing block" dla
   * potomków z `position: fixed`. Efekt: `fixed inset-0` NIE liczy się
   * względem viewportu, tylko względem `.page-transition` (elementu
   * o szerokości `max-w-5xl` z paddingami safe-area). `createPortal`
   * renderuje overlay bezpośrednio pod `<body>` — a `body` nie ma
   * `transform`, więc `fixed inset-0` znowu znaczy „względem viewportu".
   */
  return createPortal(
    <div
      aria-hidden
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-hidden transition-opacity duration-700"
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
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="absolute rounded-full border"
          style={{
            inset: 0,
            margin: 'auto',
            // `150vmax` = 150 % WIĘKSZEGO boku viewportu (a nie mniejszego
            // jak `vmin`). Poprzednio `min(60vmin, 520px)` dawało na
            // desktopie bazę 520 px, więc przy `scale(0.85)` (peak opacity
            // w klatce `atelierRing`) promień pierścienia wynosił ~221 px
            // od środka — krawędzie ekranu 1920 px były oddalone o 960 px,
            // więc pierścień NIGDY do nich nie docierał. Widoczny efekt:
            // „rozchodzi się tylko na połowę ekranu".
            //
            // `150vmax` daje na 1920 × 1080:
            //   • start (`scale 0.3`):   864 px średnicy — widoczny nucleus,
            //   • peak (`scale 0.85`):  2448 px średnicy, promień 1224 px
            //     — z zapasem ponad przekątną viewportu (~1101 px),
            //   • koniec (`scale 2.5`): 7200 px — czysto ucinane przez
            //     `overflow-hidden`.
            // Analogicznie na mobile: 390 × 844 → peak promień ~612 px >
            // przekątna 464 px. Pierścienie przelatują przez CAŁY ekran
            // niezależnie od formatu.
            width: '150vmax',
            height: '150vmax',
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
        Core — `relative` sprawia, że element jest pozycjonowany, więc
        maluje się PO pierścieniach (są wcześniejsze w DOM).
      */}
      <span
        className="relative h-4 w-4 rounded-full"
        style={{
          background: 'var(--c-accent)',
          // Poprzednio `0 0 140px 40px var(--c-accent)` przy `scale(1.4)`
          // tworzyło solidną plamę o promieniu ~330 px — na jasnym motywie
          // widoczną jako ciemny prostokąt wypełniający większość ekranu.
          // Teraz glow jest mniejszy i półprzezroczysty.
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
