# ATELIER OS

Osobista aplikacja webowa do rozwoju rysunku cyfrowego. Mentor AI (Gemini / Groq) + statystyki umiejętności + galeria prac + społeczność + własne i18n (PL/EN).

**Wersja:** Alpha 1.3v (stała `VERSION` w `src/components/nav.tsx`)

## Stack

- Next.js 15 (App Router, `src/app`) + TypeScript (strict)
- Tailwind CSS 4
- Bun (package manager + runtime)
- Supabase: Auth (email + hasło, Google), Postgres + RLS
- AI: Gemini (`@google/genai`) lub Groq (fetch, API zgodne z OpenAI)
- Vitest (unit), Playwright (e2e), Prettier
- i18n: własny system (bez biblioteki) — PL/EN, cookie + localStorage, domyślnie **EN**

## Zakładki (kolejność = numeracja modułów, lewo→prawo)

| # | Ścieżka | Moduł UI |
|---|---|---|
| 01 | `/stats` | Diagnostyka umiejętności |
| 02 | `/community` (+ `/community/new`, `/u/[id]`) | Społeczność |
| 03 | `/chat` | Mentor AI |
| 04 | `/gallery` | Galeria prac |
| 05 | `/profile` | Profil użytkownika |
| 06 | `/settings` | Ustawienia |

Poza tabami: `/login`, `/register`, `/auth/callback`, `/p/[id]`. Strona `/` przekierowuje na `/stats`.

## i18n

- System: `src/lib/i18n/` — `types.ts`, `index.ts`, `server.ts`, `context.tsx`, `dictionaries/en.ts` (source of truth), `dictionaries/pl.ts` (typ `Dictionary` wymusza zgodność kluczy przy `tsc`).
- Cookie `atelier-os:language` (odczyt po SSR → `<html lang>` bez migotania), mirror w `localStorage` (`atelier-os:language`).
- `DEFAULT_LANGUAGE = 'en'` — bez cookie startuje po angielsku.
- Wszystkie widoczne stringi przechodzą przez `t(...)` z `useI18n()`; SSR przez `translate(language, key, vars)`.
- Klucze id-driven (kompilator pilnuje kompletności):
  - `skill.*` ← `SkillKey` (`anatomy`, `pose`, `line`, `color`, `light`, `detail`)
  - `rank.*` ← `Rank.id` z `src/lib/ranks.ts`
  - `theme.*` ← `Theme.id` z `src/lib/themes.ts` (+ `custom`)
- **Świadomie NIE tłumaczone:**
  - `SYSTEM_PROMPT` w `src/lib/defaults.ts` — mentor rozmawia po polsku zawsze, niezależnie od UI.
  - Hinty SQL w `describeError()` / `translateError()` (`community-client.ts`, `profile-client.ts`, `gallery/page.tsx`) — to instrukcje operatorskie („uruchom migrację 0008…"), nie UI.

## Konwencje

- Kod po angielsku; teksty w UI przez dictionary, nie hardkodowane.
- Komponenty w `src/components/`, logika w `src/lib/`.
- Klucze localStorage poprzedzone `atelier-os:` (`language`, `theme`, `custom-theme`, `custom-tokens`).
- Motywy: 5 presetów + własny (colorpicker); każdy = primary + accent + mode (light/dark).
- Bez nowych zależności bez konsultacji.
- Nie zmieniaj `next-env.d.ts`, `postcss.config.mjs`, `next.config.ts` bez powodu.
- **Preferuj diff zamiast zrzutu całych plików** — user zgłaszał wysokie zużycie tokenów; przy zmianach pokazuj tylko zmienione fragmenty (z kontekstem), chyba że user poprosi o cały plik.

## Wersja

- `VERSION` w `src/components/nav.tsx` — format `Alpha X.Yv`.
- Podnoś minor (1.3 → 1.4) **za każdym razem, gdy user mówi że pushuje na GitHub**, chyba że poprosi inaczej.
- Synchronizuj z `README.md` (obecnie README mówi „Alpha 1.2v" — rozjazd do naprawy).

## Komendy

- `bun run dev` — dev
- `bun run build` — build (przed commitem warto)
- `bunx tsc --noEmit` — sprawdzenie typów
- `bun run test` / `bun run test:e2e`
- `bun run format`

## Konfiguracja (`.env.local`)

