-- Fix: ERROR 42703 column "is_admin" of relation "profiles" does not exist
--
-- Wywoływane przez: supabase/grant_admin.sql (linia ~20: update public.profiles set is_admin = true ...)
-- Przyczyna: kolumna is_admin nigdy nie została dodana migracją, a skrypt grantowania
--            zakładał, że istnieje.
--
-- Migracja jest idempotentna (IF NOT EXISTS) — można ją bezpiecznie puścić na bazie,
-- na której część obiektów już istnieje.
--
-- UWAGA: zmień numer 0012 na kolejny wolny numer w supabase/migrations/.

-- 1) Brakująca kolumna — to naprawia błąd 42703.
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

comment on column public.profiles.is_admin is
  'Globalne uprawnienie administratora. Ustawiane wyłącznie ręcznie (SQL) / przez grant_admin.';

-- 2) Indeks pod wyszukiwanie adminów (częściowy — adminów jest mało).
create index if not exists profiles_is_admin_idx
  on public.profiles (id)
  where is_admin;

-- 3) Helper sprawdzający, czy zalogowany użytkownik jest adminem.
--    SECURITY DEFINER + search_path = public, żeby uniknąć rekurencji RLS
--    przy politykach typu: using (public.is_admin()).
--    Jeśli w repo istnieje już helper o tej nazwie z inną sygnaturą,
--    usuń tę sekcję i użyj istniejącego.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 4) Wzór grantowania admina po naprawie (uruchamiaj RĘCZNIE w SQL Editorze,
--    nie przez migrację — dlatego jest zakomentowany).
--
--    Zastąp <UUID_USERA> identyfikatorem użytkownika z auth.users / public.profiles:
--
-- do $$
-- declare
--   v_admin_id uuid := '<UUID_USERA>';
-- begin
--   if not exists (select 1 from public.profiles where id = v_admin_id) then
--     raise exception 'grant_admin: brak profilu dla %', v_admin_id;
--   end if;
--
--   update public.profiles set is_admin = true where id = v_admin_id;
--   raise notice 'grant_admin: przyznano admina %', v_admin_id;
-- end;
-- $$;
