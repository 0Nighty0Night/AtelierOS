# ATELIER OS

Osobista aplikacja webowa do rozwoju rysunku cyfrowego. Mentor AI (Gemini / Groq) + statystyki umiejętności + galeria prac + społeczność + własne i18n (PL/EN).

**Wersja:** 1.0v (stała `VERSION` w `src/components/nav.tsx`)

## Stack

- Next.js 16 (App Router, `src/app`) + TypeScript (strict)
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

Poza tabami: `/login`, `/register`, `/auth/callback`, `/p/[id]`, `/admin` (tylko dla `is_admin = true`). Strona `/` przekierowuje na `/stats`.

## i18n

- System: `src/lib/i18n/` — `types.ts`, `index.ts`, `server.ts`, `context.tsx`, `dictionaries/en.ts` (source of truth), `dictionaries/pl.ts` (typ `Dictionary` wymusza zgodność kluczy przy `tsc`).
- Cookie `atelier-os:language` (odczyt po SSR → `<html lang>` bez migotania), mirror w `localStorage` (`atelier-os:language`).
- `DEFAULT_LANGUAGE = 'en'` — bez cookie startuje po angielsku.
- Wszystkie widoczne stringi przechodzą przez `t(...)` z `useI18n()`; SSR przez `translate(language, key, vars)`.
- Klucze id-driven (kompilator pilnuje kompletności):
  - `skill.*` ← `SkillKey` (`anatomy`, `pose`, `line`, `color`, `light`, `detail`)
  - `rank.*` ← `Rank.id` z `src/lib/ranks.ts` (`void`, `adept`, `apprentice`, `craftsman`, `artist`, `master`, `virtuoso`, `legend`)
  - `theme.*` ← `Theme.id` z `src/lib/themes.ts` (`atelier`, `midnight`, `sakura`, `forest`, `palette`, `custom`)
- **Świadomie NIE tłumaczone:**
  - `SYSTEM_PROMPT` w `src/lib/defaults.ts` — mentor rozmawia po polsku zawsze, niezależnie od UI.
  - Hinty SQL w `describeError()` / `translateError()` (`community-client.ts`, `profile-client.ts`, `gallery/page.tsx`) — to instrukcje operatorskie („uruchom migrację 0008…"), nie UI.

## Konwencje

- Kod po angielsku; teksty w UI przez dictionary, nie hardkodowane.
- Komponenty w `src/components/`, logika w `src/lib/`.
- Klucze localStorage poprzedzone `atelier-os:` (`language`, `theme`, `custom-theme`, `custom-tokens`).
- Motywy: 5 presetów + własny (colorpicker); każdy = primary + accent + mode (light/dark).
- Bez nowych zależności bez konsultacji.
- Nie zmieniaj `next-env.d.ts`, `postcss.config.mjs`, `next.config.ts` bez powodu — są generowane lub wrażliwe.
- **Preferuj diff zamiast zrzutu całych plików** — user zgłaszał wysokie zużycie tokenów; przy zmianach pokazuj tylko zmienione fragmenty (z kontekstem), chyba że user poprosi o cały plik.

## Migracje (`supabase/migrations/`)

- Format `NNNN_nazwa.sql`, sekwencja bez dziur i duplikatów. Kolejność aplikacji = kolejność numeryczna (0001 → najwyższy).
- Każda migracja idempotentna — `create … if not exists`, `drop … if exists`, `alter table … add column if not exists`.
- Na końcu pliku `select pg_notify('pgrst', 'reload schema')` — przeładowanie cache schematu w PostgREST.
- Banowanie: `0016_admin.sql` (kolumny + trigger podstawowy) + pełna egzekucja na wszystkich 6 tabelach (`posts`, `post_comments`, `messages`, `thoughts`, `gallery_items`, `chat_group_messages`) w dalszych migracjach. Endpointy `service_role` mają dodatkowy check w `src/lib/ban-check.ts` + `bannedResponseIfBanned()` wywoływane na starcie handlera `POST` — trigger SQL ich nie łapie, bo `auth.uid()` jest `NULL` w kontekście `service_role`.
- Wyszukiwanie użytkowników działa przez bezpośredni SELECT z `profiles` (`searchUsers` w `community-client.ts`) — po `0017_profiles_public_read.sql` każdy zalogowany może czytać wszystkie profile publiczne. Endpoint `/api/profiles/search` nie istnieje; wszelki fallback do niego jest martwy i należy go usuwać przy spotkaniu.
- Skrypty administracyjne (nie migracje): `supabase/admin-grant.sql`, `supabase/admin-revoke.sql` — uruchamiane ręcznie w SQL Editorze z UUID użytkownika. Wymagają wcześniej zaaplikowanego `0016_admin.sql`.

## Wersja

- `VERSION` w `src/components/nav.tsx` — format `X.Yv` (np. `1.0v`, `1.1v`).
- `1.0v` to pierwsze pełne wydanie (poza fazą alpha). Kolejne wydania: `1.1v`, `1.2v`, …
- Podnoś minor **przy publicznym wydaniu** (push na GitHub), nie przy każdym commicie.
- `VERSION` zawsze zsynchronizowana z `README.md`.

## Komendy

- `bun run dev` — dev
- `bun run build` — build (przed commitem warto)
- `bunx tsc --noEmit` — sprawdzenie typów
- `bun run test` / `bun run test:e2e`
- `bun run format` / `bun run format:check`

## Konfiguracja (`.env.local`)

Zmienne środowiskowe:

- `NEXT_PUBLIC_SUPABASE_URL` — URL projektu Supabase.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — publiczny klucz anon (bezpieczny w kliencie).
- `SUPABASE_SERVICE_ROLE_KEY` — klucz `service_role` (tylko server-side; nigdy do klienta; placeholder `"..."` też jest odrzucany).
- `APP_ENCRYPTION_KEY` — klucz AES-256-GCM do szyfrowania kluczy AI (`gemini_api_key_encrypted` / `groq_api_key_encrypted` w `public.profiles`); 32 bajty hex, generowany przez `openssl rand -hex 32`. Używany wyłącznie server-side w `src/lib/crypto.ts`.

`.env.local` **nie jest commitowany** (patrz `.gitignore`).
