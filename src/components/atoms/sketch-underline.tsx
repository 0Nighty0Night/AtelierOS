import type { ReactNode } from 'react';

interface SketchUnderlineProps {
  children: ReactNode;
  className?: string;
}

/**
 * Podkreśla tekst „odręczną" kreską SVG (klasa `.sketch-underline`
 * w globals.css). Kolor kreski dziedziczy z `currentColor`, więc na
 * parencie można nałożyć `text-accent` albo `text-primary` — i kreska
 * zmieni kolor razem z tekstem.
 *
 * Używać jako inline w nagłówkach: `<SketchUnderline>Galeria</SketchUnderline>`.
 */
export function SketchUnderline({ children, className }: SketchUnderlineProps) {
  return (
    <span className={`sketch-underline ${className ?? ''}`}>{children}</span>
  );
}
