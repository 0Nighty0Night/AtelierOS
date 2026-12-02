-- ATELIER OS — 0017 public profile read
-- Naprawia błąd „profile not found” przy wejściu na profil innego
-- użytkownika z zakładki Społeczność.
--
-- PRZYCZYNA
-- ---------
-- Polityka RLS na public.profiles („profiles select own”, utworzona
-- w 0001_init.sql i ponownie w 0002_profile_visual.sql) dopuszcza SELECT
-- wyłącznie własnego wiersza (auth.uid() = id).
-- `fetchPublicProfile` (community-client.ts) odpytuje PostgREST o profil
-- innego użytkownika po `id` — RLS zwraca 0 wierszy bez błędu,
-- `maybeSingle()` daje `data = null`, fallback BASIC też nie ma wiersza,
-- więc funkcja zwraca `null` i /u/[id]/page.tsx renderuje „Profil nie
-- istnieje”.
--
-- Skutek uboczny tego samego problemu: feed nie pokazywał nazw ani
-- avatarów innych autorów (`enrichPosts` robi `id IN (…)` na `profiles`
-- i — poza własnym wierszem — dostawał puste wyniki).
--
-- ROZWIĄZANIE
-- -----------
-- Nowa polityka SELECT dla `authenticated` bez warunku — każdy zalogowany
-- widzi wszystkie profile publiczne (tak jak profile publiczne w mediach
-- społecznościowych). Polityki RLS sumują się przez OR, więc:
--   • „profiles select own” (authenticated)  → dalej działa,
--   • „profiles anon deny” (anon)            → pozostaje nietknięta,
--   • „profiles select public” (authenticated) → nowa, `using (true)`.
--
-- UWAGA (świadoma decyzja — do rozważenia przed publicznym wdrożeniem)
-- --------------------------------------------------------------------
-- `profiles` zawiera kolumny wrażliwe:
--   • `email`                    — backfill z auth.users w 0003_community.sql,
--   • `gemini_api_key_encrypted` — szyfrowane AES-256-GCM,
--   • `groq_api_key_encrypted`   — szyfrowane AES-256-GCM.
-- Ten grant pozwala dowolnemu zalogowanemu użytkownikowi odczytać je przez
-- PostgREST, jeśli skonstruuje własne zapytanie o te kolumny (np. z konsoli
-- przeglądarki). Standardowy kod aplikacji tych kolumn NIE selektuje
-- (community-client.ts → PROFILE_FIELDS_FULL / PROFILE_FIELDS_BASIC).
-- Klucze API są bezużyteczne bez klucza serwera, ale `email` jest
-- plaintextem — to realny wyciek prywatności.
--
-- Jeśli zależy Ci na pełnej ochronie `email` i kluczy API, zamiast tego
-- grantu lepszym rozwiązaniem jest widok:
--
--   create or replace view public.public_profiles as
--     select id, display_name, handle, bio, avatar_url, banner_url,
--            tagline, location, website_url, instagram_handle,
--            artstation_handle, mediums, styles, featured_skill_keys,
--            influences, open_for_commissions, profile_accent,
--            profile_banner_pattern, pinned_post_id, skills,
--            streak_count, streak_last_date, created_at,
--            is_admin, is_banned
--     from public.profiles;
--   grant select on public.public_profiles to authenticated, anon;
--
-- …plus przełączenie `fetchPublicProfile` na `.from('public_profiles')`
-- i wycofanie tej polityki (`drop policy "profiles select public"`).
-- Widok domyślnie działa jako definer, więc RLS na `profiles` jest dla
-- niego pomijany — a eksponuje wyłącznie kolumny z whitelisty.
--
-- Migracja jest idempotentna — można uruchomić wielokrotnie.

-- Parser sqlfluff (reguła PRS) nie wspiera gramatyki `DROP POLICY` /
-- `CREATE POLICY` w dialekcie `postgres`, więc raportuje te instrukcje jako
-- parse errors, mimo że są poprawne. Repo ma już `exclude_rules = PRS`
-- (.sqlfluff) i `supabase/migrations/` w `.sqlfluffignore`; poniższe inline
-- `noqa` to fallback, gdy linter działa z pominięciem tych plików (np. gdy
-- Aider uruchamia `sqlfluff` z innego cwd niż root repo).
-- noqa: disable=PRS

drop policy if exists "profiles select public" on public.profiles;
create policy "profiles select public" on public.profiles
  for select
  to authenticated
  using (true);

-- noqa: enable=PRS

select pg_notify('pgrst', 'reload schema');
