-- ATELIER OS - profile visuals (avatar, banner, bio)
-- Wklej całość w Supabase -> SQL Editor -> Run (jedno query, wiele instrukcji
-- jest OK w SQL Editorze). Nie uruchamiaj tego w Logs Explorerze.
-- UWAGA: jeśli migracja była już uruchomiona, to polecenia są idempotentne.

-- 1) Kolumny
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;

-- 2) Uprawnienia kolumnowe
--    Poprzednie migracje odebrały wszystko (revoke all) i przyznały konkretne
--    kolumny. Trzeba dołożyć nowe kolumny do WSZYSTKICH trzech komend
--    (select, insert, update), inaczej pierwszy upsert nowego użytkownika
--    (INSERT path) wywali się z "permission denied for column".

-- select
grant select (bio, avatar_url, banner_url) on public.profiles to authenticated;
-- insert (KLUCZOWE — brak tego powodował, że zapis profilu "nie działał")
grant insert (bio, avatar_url, banner_url) on public.profiles to authenticated;
-- update
grant update (bio, avatar_url, banner_url) on public.profiles to authenticated;

-- 3) Upewniamy się, że display_name też ma grant insert (jest w 0001, ale
--    dorzucamy dla pewności, na wypadek gdyby ktoś zmodyfikował granty).
do $$
begin
  begin
    execute 'grant insert (display_name) on public.profiles to authenticated';
  exception when undefined_column then
    null;
  end;
end $$;

-- 4) Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
