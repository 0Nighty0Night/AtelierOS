/**
 * Kolor paska oceny mentora w skali 1–10 — w systemie tokenów motywu.
 *
 * Wcześniej: cztery twarde heksy (`#e11d48` ≤3, `#f59e0b` 4–6, `#84cc16`
 * 7–8, `#22c55e` 9–10) — na motywach innych niż „atelier" wyglądały jak
 * paleta domyślna z Tailwinda. Teraz: **ciągła** interpolacja między
 * `--c-accent` (ciepły, niska ocena) a `--c-primary` (chłodniejszy,
 * wysoka ocena). Barwa reaguje na motyw i jest gradientem, nie 4 pasmami —
 * czytelna na `verdigris`, `inkwash`, `oxblood` bez dodatkowej pracy.
 *
 * `color-mix()` jest wspierany przez Chrome 111+, Safari 16.2+, Firefox
 * 113+ — czyli cały target PWA iOS 16+ / Android 13+. Sam Tailwind v4
 * opiera na nim większość utilities (np. `bg-primary/20`), więc to nie
 * jest dodatkowa zależność, tylko użycie istniejącej.
 *
 * Bezpiecznie dla wartości spoza skali: clamp do 1–10. `0` (nie zdarza
 * się w danych z AI, ale teoretycznie możliwe) renderuje najcieplejszy
 * kolor — lepiej pokazać skraj niż błąd.
 */
export function scoreColor(value: number): string {
  const v = Math.max(1, Math.min(10, value));
  // 0% primary (czyli 100% accent = ciepły) → 1/10
  // 100% primary (czyli 0% accent = chłodny) → 10/10
  const primaryPct = Math.round(((v - 1) / 9) * 100);
  return `color-mix(in srgb, var(--c-primary) ${primaryPct}%, var(--c-accent))`;
}
