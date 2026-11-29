# ATELIER OS

Osobista aplikacja webowa do rozwoju rysunku cyfrowego. Mentor AI (Gemini) + statystyki umiejętności + galeria prac.

## Stack

- Next.js 15 (App Router, src/app)
- TypeScript (strict)
- Tailwind CSS 4
- Bun jako package manager i runtime (bun run dev, bun install)
- Gemini przez @google/genai (klucz w Ustawieniach -> localStorage, prototyp)
- Vitest (unit) + Playwright (e2e)
- Prettier

## Zakładki

- /stats — paski umiejętności 0-100 (suwaki, localStorage atelier-os:skills)
- /chat — rozmowa z Gemini, render markdown
- /gallery — prace w localStorage atelier-os:gallery
- /settings — klucz API (atelier-os:api-key), model (atelier-os:model), motyw (atelier-os:theme, atelier-os:custom-theme, atelier-os:custom-tokens)

Strona / przekierowuje na /stats.

Nawigacja: logo + wersja na górze (stały pasek), taby na dole (fixed, mobile-first).

## Konwencje

- Wszystko po polsku w UI, kod po angielsku.
- Komponenty w src/components/, logika w src/lib/.
- Klucze localStorage poprzedzone "atelier-os:".
- Motywy: 5 presetów + własny (colorpicker). Każdy motyw to primary + accent + mode (light/dark).
- Nie dodawaj nowych zależności bez konsultacji.
- Nie zmieniaj next-env.d.ts, postcss.config.mjs, next.config.ts bez powodu.

## Wersja

- Wersja w nawiasie obok logo: "Alpha X.Yv" (stała `VERSION` w src/components/nav.tsx).
- Podnoś minor (1.1 -> 1.2) **za każdym razem, gdy user mówi że pushuje na GitHub**, chyba że poprosi inaczej.

## Komendy

- bun run dev — dev
- bun run build — build (przed commitem warto)
- bunx tsc --noEmit — sprawdzenie typów
- bun run test / bun run test:e2e
- bun run format

## TODO / pomysły

- Połączyć AI ze statystykami (AI zwraca JSON -> update pasków)
- Przenieść galerię z localStorage na coś trwałego (SQLite/Supabase)
- Przenieść klucz API na serwer (poza prototypem)
