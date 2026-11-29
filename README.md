# ATELIER OS

Osobista aplikacja webowa do rozwoju rysunku cyfrowego. Mentor AI (Gemini / Groq) + statystyki umiejętności + galeria prac + społeczność.

**Wersja:** Alpha 1.2v

## Stack

- Next.js 15 (App Router, `src/app`) + TypeScript (strict)
- Tailwind CSS 4
- Bun (package manager + runtime)
- Supabase: Auth (email + hasło, Google), Postgres + RLS
- AI: Gemini (`@google/genai`, SDK) lub Groq (fetch, API zgodne z OpenAI)
- Vitest (unit), Playwright (e2e), Prettier

## Zakładki

    /stats      paski umiejętności 0-100, ranga, seria dni
    /chat       mentor AI, aktywacja dnia, status STANDBY/OFF, upload zdjęć
    /gallery    prace zapisywane automatycznie z chatu
    /community  feed postów, wyszukiwarka, /community/new, /u/[id]
    /profile    banner, avatar, bio, paski
    /settings   provider AI, modele, motywy (5 presetów + własny), reset

Strona `/` przekierowuje na `/stats`.

## Jak działa mentor

1. Użytkownik wysyła zdjęcie pracy przez `/chat` (kompresja do 1400 px JPEG, max 20 MB).
2. Zdjęcie trafia do `gallery_items`.
3. Mentor zwraca blok `review` (nagłówek + 6 ocen 1-10, skala akademicka) oraz `skill-update` (delty pasków +1..+5 / -2..-5).
4. Po odpowiedzi mentora wpis w galerii dostaje `mentor_header` / `mentor_scores`.

Ta sama praca nie jest oceniana dwa razy.

## Konfiguracja

Utwórz `.env.local` w korzeniu projektu:

    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_ANON_KEY=
    SUPABASE_SERVICE_ROLE_KEY=
    ENCRYPTION_KEY=

- Zmienne `NEXT_PUBLIC_*` są wbudowywane przy starcie — po zmianie zrestartuj `bun run dev`.
- `SUPABASE_SERVICE_ROLE_KEY` i `ENCRYPTION_KEY` używaj **wyłącznie** po stronie serwera.
- Klucze API dostawców AI nie żyją w env — użytkownik podaje je w `/settings`, są szyfrowane (AES-256-GCM) i trzymane w `profiles`.

## Baza danych

Migracje w `supabase/migrations/` (`0001`–`0007`). Wklej zawartość plików w kolejności w Supabase → SQL Editor → Run.

Po każdej migracji:

    select pg_notify('pgrst', 'reload schema');

## Komendy

    bun install          # zależności
    bun run dev          # dev
    bun run build        # build (przed commitem warto)
    bunx tsc --noEmit    # sprawdzenie typów
    bun run test         # vitest
    bun run test:e2e     # playwright
    bun run format       # prettier

## Struktura

    src/app/                 trasy (stats, chat, gallery, community, profile, settings)
    src/app/api/             route handlery: chat, posts, users/search, users/[id], profile/gemini-key
    src/components/          nav, stat-bar, review-card, gallery-picker, post-card, session-provider
    src/lib/                 defaults, profile-client, profile-server, community-client, markdown, types, themes
    src/lib/supabase/        client + server (SSR)
    supabase/migrations/     migracje SQL 0001-0007

## TODO

- Połączyć AI ze statystykami w obie strony (auto-apply delt bez zatwierdzania)
- Trwałe przechowywanie galerii (Storage/SQLite zamiast rekordów w Postgresie)
- Rate limiting na `/api/chat` i `/api/posts`
