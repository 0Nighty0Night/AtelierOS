'use client';

import { useEffect, useState, type ReactNode } from 'react';

/**
 * Delikatne wejście strony — fade + lekki slide w górę.
 *
 * Komponent jest zamontowany wewnątrz `app/template.tsx`, więc Next.js
 * remontuje go przy KAŻDEJ nawigacji (template różni się od layout tym, że
 * nie jest współdzielony między stronami). Dzięki temu każda zmiana trasy
 * dostaje jedną, spójną animację wejścia — bez ręcznego wywoływania
 * transition na `pathname`.
 *
 * Animacja jest na `opacity` + `transform` (GPU), więc nie wywołuje layoutu
 * ani repaintu — dlatego nie stutteruje na scrollu ani przy przełączaniu
 * zakładek.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // requestAnimationFrame zamiast setTimeout: czekamy do następnej klatki,
    // więc initial render widzi `data-ready="false"` (opacity 0), a dopiero
    // potem zmieniamy atrybut → CSS animation odpala się od zera.
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="page-transition" data-ready={ready ? 'true' : 'false'}>
      {children}
    </div>
  );
}
