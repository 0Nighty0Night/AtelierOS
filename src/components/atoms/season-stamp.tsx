'use client';

/**
 * Wersja UI — MUSI być spójna z `VERSION` w `src/components/nav.tsx`
 * (tam pokazywana jako `(1.3v)` od `lg`, tutaj jako `01 · 1.3 · ROK`).
 * Patrz CLAUDE.md, sekcja „Wersja aplikacji w UI”.
 */
export const VERSION = '1.3';

/**
 * Stopka redakcyjna na dole `<main>` — wypełnia puste pole między treścią
 * strony a krawędzią bezpieczną. Numer zeszytu · wersja · rok.
 *
 * Cała treść jest celowo CZYSTO NUMERYCZNA (i `aria-hidden`), więc nie
 * wymaga kluczy i18n — nie ma tu nic do przetłumaczenia. Zgodnie z CLAUDE.md
 * nie wstawiamy w JSX tekstów widocznych dla użytkownika, ale same cyfry
 * to dane, nie treść.
 *
 * `'use client'` — `new Date()` w SSR zamroziłby rok przy pierwszym renderze
 * serwera; w trybie klienta liczy się data z przeglądarki, więc po Nowym
 * Roku stamp odświeży się bez deployu.
 */
export function SeasonStamp() {
  const year = new Date().getFullYear();
  return (
    <div className="mt-16 flex select-none items-center gap-3" aria-hidden>
      <span
        className="h-px flex-1"
        style={{
          background: 'linear-gradient(90deg, transparent, var(--c-line))',
        }}
      />
      <span
        className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.28em] text-ink-muted/50"
        // `tnum`/`lnum` — cyfry w numerze zeszytu muszą się wyrównywać;
        // `.font-mono` ustawia to globalnie, ale tu powtarzamy lokalnie,
        // bo klasa mono jest aplikowana przez Tailwind, a nie przez font-family
        // w kaskadzie rodzica.
        style={{ fontFeatureSettings: "'tnum' 1, 'lnum' 1" }}
      >
        01 · {VERSION} · {year}
      </span>
      <span
        className="h-px flex-1"
        style={{
          background: 'linear-gradient(90deg, var(--c-line), transparent)',
        }}
      />
    </div>
  );
}
