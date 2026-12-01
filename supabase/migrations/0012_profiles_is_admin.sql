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
--    SECURITY DEFINER + pusty search_path (''), żeby zapobiec search_path injection
--    (Supabase linter: 0029_function_search_path_mutable).
--    Wszystkie odwołania w ciele funkcji są w pełni kwalifikowane
--    (auth.uid(), public.profiles), a coalesce/current_setting pochodzą z pg_catalog,
--    więc pusty search_path jest bezpieczny.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- 4) Uprawnienia.
--    Domyślnie EXECUTE trafia do PUBLIC — odbieramy to roli-widmu PUBLIC
--    (PUBLIC istnieje w każdym Postgresie, więc ten REVOKE jest bezpieczny wszędzie).
--    Role anon/authenticated/service_role są specyficzne dla Supabase — nadawanie
--    i odbieranie wykonujemy tylko jeśli istnieją, inaczej migracja pada na
--    "ERROR: role ... does not exist" (np. w gołym Postgresie / CI).
revoke all on function public.is_admin() from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.is_admin() from anon';
  end if;

  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function public.is_admin() to authenticated';
  end if;

  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.is_admin() to service_role';
  end if;
end;
$$;

-- 5) Wzór grantowania admina po naprawie (uruchamiaj RĘCZNIE w SQL Editorze,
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
