# ATELIER OS

Osobista aplikacja webowa do rozwoju rysunku cyfrowego. Mentor AI (Gemini / Groq) + statystyki umiejętności + galeria prac + społeczność.

**Wersja:** 1.0v

## Stack

- Next.js 16 (App Router, `src/app`) + TypeScript (strict)
- Tailwind CSS 4
- Bun (package manager + runtime)
- Supabase: Auth (email + hasło, Google), Postgres + RLS
- AI: Gemini (`@google/genai`, SDK) lub Groq (fetch, API zgodne z OpenAI)
- i18n: własny system (PL/EN) — cookie + localStorage, domyślnie EN
- Vitest (unit), Playwright (e2e), Prettier

## Zakładki

    /stats      paski umiejętności 0-100, ranga, seria dni, radar
    /community  feed postów, wyszukiwarka, /community/new, /u/[id]
    /chat       mentor AI, aktywacja dnia, status STANDBY/OFF, upload zdjęć, grupy
    /gallery    prace zapisywane automatycznie z chatu
    /profile    banner, avatar, bio, paski, edytor profilu artystycznego, myśl 24h
    /settings   provider AI, modele, motywy (5 presetów + własny), reset

Strona `/` przekierowuje na `/stats`.

## Jak działa mentor

1. Użytkownik wysyła zdjęcie pracy przez `/chat` (kompresja do 1400 px JPEG, max 20 MB).
2. Zdjęcie trafia do `gallery_items`.
3. Mentor zwraca blok `review` (nagłówek + 6 ocen 1-10, skala akademicka) oraz `skill-update` (wartości bezwzględne 0-100 — nadpisują paski, nie dodają punktów).
4. Po odpowiedzi mentora wpis w galerii dostaje `mentor_header` / `mentor_scores`, a paski umiejętności aktualizują się automatycznie.

Ta sama praca nie jest oceniana dwa razy.

## Konfiguracja

Utwórz `.env.local` w korzeniu projektu:

    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_ANON_KEY=
    SUPABASE_SERVICE_ROLE_KEY=
    APP_ENCRYPTION_KEY=

- Zmienne `NEXT_PUBLIC_*` są wbudowywane przy starcie — po zmianie zrestartuj `bun run dev`.
- `SUPABASE_SERVICE_ROLE_KEY` i `APP_ENCRYPTION_KEY` używaj **wyłącznie** po stronie serwera (`APP_ENCRYPTION_KEY` = 32-bajtowy hex z `openssl rand -hex 32`).
- Klucze API dostawców AI nie żyją w env — użytkownik podaje je w `/settings`, są szyfrowane (AES-256-GCM) i trzymane w `profiles`.

## Baza danych

Migracje w `supabase/migrations/`. Wklej zawartość plików **w kolejności numerycznej** (od `0001` do najnowszej) w Supabase → SQL Editor → Run.

Po każdej migracji:

    select pg_notify('pgrst', 'reload schema');

Skrypty administracyjne (osobne, nie są migracjami):

- `supabase/admin-grant.sql` — nadaje rangę admina wybranemu kontu (podmień placeholder UUID).
- `supabase/admin-revoke.sql` — odbiera rangę.

## Komendy

    bun install          # zależności
    bun run dev          # dev
    bun run build        # build (przed commitem warto)
    bunx tsc --noEmit    # sprawdzenie typów
    bun run test         # vitest
    bun run test:e2e     # playwright
    bun run format       # prettier

## Struktura

    src/app/                 trasy (stats, community, chat, gallery, profile, settings, admin)
    src/app/api/             route handlery: chat, posts, users/search, users/[id],
                             profile/gemini-key, friends, messages, notifications, thoughts
    src/components/          nav, stat-bar, review-card, gallery-picker, post-card,
                             session-provider, profile-identity, profile-customizer,
                             social-hub, friends-rail, thought-card, thought-editor
    src/lib/                 defaults, profile-client, profile-server, community-client,
                             social-client, thoughts-client, markdown, types, themes,
                             artistic-options, ranks, streak, ban-check, crypto
    src/lib/i18n/            własny system i18n (PL/EN: dictionary + context + server)
    src/lib/supabase/        client + server (SSR)
    supabase/migrations/     migracje SQL (0001 → najnowsza, w kolejności)

## TODO

- Trwałe przechowywanie galerii w Storage/S3 zamiast `data:` URL w Postgresie (`gallery_items.data_url`)
