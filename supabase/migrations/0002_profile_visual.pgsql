-- ATELIER OS - profile visuals (avatar, banner, bio) — poprawione granty
-- Wklej do Supabase -> SQL Editor -> Run.
-- Oczekiwany wynik: "Success. No rows returned".
-- Reload cache PostgREST uruchom OSOBNO (nowe query):
--   select pg_notify('pgrst', 'reload schema');
-- Wynik "pg_notify" w SQL Editorze to SUKCES (funkcja zwraca wiersz),
-- nie błąd. Tabela i uprawnienia zdążyły się zapisać.

-- 1) Kolumny (bezpieczne, jeśli już są — pomijane)
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;

-- 2) Re-sync grantów: start od zera i przyznaj komplet kolumn.
--    Bez tego pierwszy upsert (INSERT path) wywala się z
--    "permission denied for column" gdy ktoś przycina tę listę.
revoke all on public.profiles from authenticated;

grant select (
  id, display_name, bio, avatar_url, banner_url,
  gemini_model, theme_id, custom_theme, custom_tokens,
  skills, streak_count, streak_last_date, mentor_status, activation_date,
  created_at, updated_at
) on public.profiles to authenticated;

grant insert (
  id, display_name, bio, avatar_url, banner_url,
  gemini_model, theme_id, custom_theme, custom_tokens,
  skills, streak_count, streak_last_date, mentor_status, activation_date
) on public.profiles to authenticated;

grant update (
  display_name, bio, avatar_url, banner_url,
  gemini_model, theme_id, custom_theme, custom_tokens,
  skills, streak_count, streak_last_date, mentor_status, activation_date
) on public.profiles to authenticated;
