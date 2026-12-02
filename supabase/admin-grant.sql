-- ============================================================
-- Nadawanie rangi Administratora (supabase/admin-grant.sql)
-- ============================================================
-- Uruchom raz na konto. Wymaga zaaplikowanych migracji — w
-- szczególności 0016_admin.sql (kolumna public.profiles.is_admin).
--
-- KROKI:
--   1. Supabase → Authentication → Users → znajdź konto → skopiuj UUID.
--   2. Podmień 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA' w linii `v_admin_text text :=`
--      na ten UUID (zostaw apostrofy).
--   3. SQL Editor → wklej cały plik → Run.
--   4. Wyloguj się i zaloguj ponownie w aplikacji (odświeży sesję i cache
--      profilu — klient trzyma is_admin w stanie).
--
-- Skrypt jest idempotentny: jeśli konto już ma rangę admina, nic nie
-- zmienia i kończy się NOTICE-em.
--
-- SQL Editor Supabase działa jako rola `postgres` — polityki RLS są
-- omijane. Nie trzeba nadawać uprawnień w osobnym kroku.
-- ============================================================

do $$
declare
  v_admin_text text := 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA';
  v_admin_id   uuid;
  v_prev_admin boolean;
begin
  -- (1) Placeholder nie podmieniony?
  if trim(v_admin_text) = 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA' then
    raise exception 'Najpierw podmień placeholder WPISZ_TUTAJ_UUID_UZYTKOWNIKA na UUID użytkownika.';
  end if;

  -- (2) Poprawność UUID (czytelny błąd zamiast 22P02 z wewnętrznego cast-a)
  begin
    v_admin_id := trim(v_admin_text)::uuid;
  exception
    when invalid_text_representation then
      raise exception 'To nie jest poprawny UUID: %. Oczekiwany format: 123e4567-e89b-12d3-a456-426614174000.', v_admin_text;
  end;

  -- (3) Migracja 0016_admin.sql musi być uruchomiona
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name   = 'profiles'
      and column_name  = 'is_admin'
  ) then
    raise exception 'Brak kolumny public.profiles.is_admin. Uruchom najpierw migrację 0016_admin.sql.';
  end if;

  -- (4) Rozróżnienie "zły UUID" vs. "brak wiersza w profiles"
  select p.is_admin into v_prev_admin
  from public.profiles p
  where p.id = v_admin_id;

  if not found then
    if not exists (select 1 from auth.users where id = v_admin_id) then
      raise exception 'Brak użytkownika o id = % (ani w auth.users, ani w public.profiles). Sprawdź UUID (Authentication → Users).', v_admin_id;
    end if;
    raise exception 'Użytkownik % istnieje w auth.users, ale nie ma wiersza w public.profiles. Uruchom backfill: insert into public.profiles (id) values (''%'');', v_admin_id, v_admin_id;
  end if;

  -- (5) Idempotencja: już admin → NOTICE, bez zmian
  if v_prev_admin then
    raise notice 'Użytkownik % jest już adminem — bez zmian.', v_admin_id;
    return;
  end if;

  -- (6) Nadaj rangę
  update public.profiles set is_admin = true where id = v_admin_id;
  if not found then
    raise exception 'Nie udało się zaktualizować profilu %.', v_admin_id;
  end if;

  raise notice 'OK. Admin nadany dla %. Wyloguj się i zaloguj ponownie w aplikacji.', v_admin_id;
end $$;
