'use client';

import { useStatus } from '@/components/status-provider';

/**
 * Nakładka przygaszająca interfejs, gdy mentor jest w stanie innym niż
 * `online`:
 *   • status 'offline'  — mocniejsze przygaszenie (~0.55),
 *   • status 'standby'  — lżejsze (~0.22).
 *
 * Kiedy mentor jest aktywny (`status === 'online'`) albo zanim stan zdąży
 * się zhydratyzować, komponent zwraca `null` — nie ma go w DOM, więc nie
 * łapie kliknięć i nie miga na wejściu/zejsciu z aktywacji.
 *
 * Poprawki względem wcześniejszej wersji:
 *   • kolor — zamiast twardego `rgba(5, 4, 3, dim)` (bardzo ciemnego,
 *     jarzącego się na jasnych motywach jak obcy czarny prostokąt)
 *     mieszamy `--c-canvas` z przezroczystością. Na ciemnym motywie daje
 *     to ciemną mgiełkę, na jasnym — jasną, więc efekt zawsze wygląda jak
 *     „tło motywu przygasza treść”, a nie jak element z innej palety.
 *   • `backdrop-filter: saturate()` — usunięty. Na `fixed inset-0`
 *     w połączeniu z `transition-all` powodował artefakty renderowania
 *     w Safari i na mobile: warstwa bywała przycinana po krawędzi
 *     viewportu i migotała — czyli dokładnie „ostro się ucina”.
 *   • `transition-[background-color]` zamiast `transition-all` —
 *     animujemy wyłącznie kolor tła przy zmianach offline ↔ standby.
 */
export function StatusDim() {
  const { status, activated, hydrated } = useStatus();

  if (!hydrated || !activated || status === 'online') return null;

  const dim = status === 'offline' ? 0.55 : 0.22;
  const percent = Math.round(dim * 100);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[200] transition-[background-color] duration-700"
      style={{
        backgroundColor: `color-mix(in srgb, var(--c-canvas) ${percent}%, transparent)`,
      }}
    />
  );
}
