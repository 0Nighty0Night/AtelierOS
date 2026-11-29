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
- /settings — klucz API (localStorage atelier-os:api-key), model (atelier-os:model)

Strona / przekierowuje na /stats.

## Konwencje

- Wszystko po polsku w UI, kod po angielsku.
- Komponenty w src/components/, logika w src/lib/.
- Klucze localStorage poprzedzone "atelier-os:".
- Styl: ciemny (zinc-950 tło, emerald akcent, mono nagłówki).
- Nie dodawaj nowych zależności bez konsultacji.
- Nie zmieniaj next-env.d.ts, postcss.config.mjs, next.config.ts bez powodu.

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
