import type { ReactNode } from 'react';

interface OrnamentProps {
  children?: ReactNode;
  className?: string;
}

/**
 * Dekoracyjny separator w stylu redakcyjnym — cienka kreska + glif serifa
 * w środku + cienka kreska. Czysta ozdoba: `aria-hidden`, więc nie wchodzi
 * do drzewa dostępności i nie wymaga kluczy i18n.
 *
 * Domyślna glifa to `·` (middot) — bezpieczna w każdym foncie. Można
 * przekazać własną (np. `✦`, `❦`, `§`) jako `children`.
 *
 * Styl bazowy pochodzi z klasy `.ornament` (globals.css).
 */
export function Ornament({ children = '·', className }: OrnamentProps) {
  return (
    <div className={`ornament ${className ?? ''}`} aria-hidden>
      {children}
    </div>
  );
}
