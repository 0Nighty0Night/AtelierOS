-- 0026_profiles_privileged_columns.sql
--
-- Zamyka dwie dziury w `public.profiles` znalezione w audycie 2026-12-13:
--
-- 1) Eskalacja uprawnień. Polityka "profiles update own" (0001) pozwala
--    edytować własny wiersz BEZ ograniczenia kolumn, więc zwykły użytkownik
--    mógł z konsoli przeglądarki ustawić sobie `is_admin = true` albo zdjąć
--    sobie bana (`is_banned = false`). Trigger poniżej odrzuca każdą zmianę
--    kolumn administracyjnych wykonaną przez role `authenticated` / `anon`.
--    Endpointy /api/admin/* używają service_role, więc działają dalej.
--
-- 2) Wyciek danych. Polityka "profiles select public" (0017) ma `using (true)`
--    i rola `authenticated` miała SELECT na całej tabeli — każdy zalogowany
--    mógł pobrać e-maile i zaszyfrowane klucze API wszystkich użytkowników.
--    Odbieramy SELECT na poziomie tabeli i nadajemy go z powrotem tylko na
--    kolumny jawne. Kolumny wrażliwe czyta wyłącznie kod serwerowy przez
--    service_role (profile-server.ts, admin/overview, gemini-key).
--
-- UWAGA NA PRZYSZŁOŚĆ: po tej migracji NOWA kolumna w `profiles` nie jest
-- automatycznie czytelna dla klienta. Dodając kolumnę, dopisz
-- `grant select (nowa_kolumna) on public.profiles to authenticated;`.
--
-- Migracja jest idempotentna.

-- ---------------------------------------------------------------------------
-- 1) Trigger chroniący kolumny administracyjne
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- `current_user` to rola wykonująca zapytanie (bez security definer).
  -- service_role i postgres (SQL Editor, funkcje definer) przechodzą.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.is_admin or new.is_banned
       or new.banned_at is not null
       or new.banned_reason is not null
       or new.banned_by is not null then
      raise exception 'Kolumny administracyjne profilu są tylko do odczytu.'
        using errcode = '42501';
    end if;
  elsif new.is_admin is distinct from old.is_admin
     or new.is_banned is distinct from old.is_banned
     or new.banned_at is distinct from old.banned_at
     or new.banned_reason is distinct from old.banned_reason
     or new.banned_by is distinct from old.banned_by then
    raise exception 'Kolumny administracyjne profilu są tylko do odczytu.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_profile_privileged_columns() from public;

drop trigger if exists trg_protect_privileged_columns on public.profiles;
create trigger trg_protect_privileged_columns
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

-- ---------------------------------------------------------------------------
-- 2) SELECT tylko na kolumny jawne
-- ---------------------------------------------------------------------------
revoke select on public.profiles from anon, authenticated;

do $$
declare
  cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'profiles'
    and column_name not in (
      'email',
      'gemini_api_key_encrypted',
      'groq_api_key_encrypted',
      'banned_reason',
      'banned_by'
    );

  execute format('grant select (%s) on public.profiles to anon, authenticated', cols);
end $$;

select pg_notify('pgrst', 'reload schema');
