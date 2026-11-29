-- ATELIER OS - profile visuals (avatar, banner, bio)
-- Wklej całość w Supabase -> SQL Editor -> Run (jedno query, wiele instrukcji
-- jest OK w SQL Editorze). Nie uruchamiaj tego w Logs Explorerze.

alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;

-- Nowe kolumny trzeba też dopisać do grantów kolumnowych (poprzednia migracja
-- odebrała wszystko i przyznała tylko wybrane kolumny).
grant select (bio, avatar_url, banner_url) on public.profiles to authenticated;
grant update (bio, avatar_url, banner_url) on public.profiles to authenticated;

-- Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
