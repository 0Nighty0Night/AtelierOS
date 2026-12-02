-- ============================================================
-- Odbieranie rangi Administratora (supabase/admin-revoke.sql)
-- ============================================================
-- Lustrzane odbicie admin-grant.sql. Uruchom raz na konto.
--
-- KROKI:
--   1. Supabase → Authentication → Users → znajdź konto → skopiuj UUID.
--   2. Podmień 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA' w linii `v_admin_text text :=`
--      na ten UUID (zostaw apostrofy).
--   3. SQL Editor → wklej cały plik → Run.
--   4. Wyloguj się i zaloguj ponownie w aplikacji.
--
-- Skrypt jest idempotentny: jeśli konto nie było adminem, kończy się
-- NOTICE-em bez zmian.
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

  -- (2) Poprawność UUID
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

  -- (4) Profil musi istnieć
  select p.is_admin into v_prev_admin
  from public.profiles p
  where p.id = v_admin_id;

  if not found then
    raise exception 'Brak profilu o id = % w public.profiles. Sprawdź UUID (Authentication → Users).', v_admin_id;
  end if;

  -- (5) Idempotencja: nie był adminem → NOTICE, bez zmian
  if not v_prev_admin then
    raise notice 'Użytkownik % nie był adminem — bez zmian.', v_admin_id;
    return;
  end if;

  -- (6) Odbierz rangę
  update public.profiles set is_admin = false where id = v_admin_id;
  if not found then
    raise exception 'Nie udało się zaktualizować profilu %.', v_admin_id;
  end if;

  raise notice 'OK. Admin odebrany dla %. Wyloguj się i zaloguj ponownie w aplikacji.', v_admin_id;
end $$;
