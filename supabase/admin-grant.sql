-- ============================================================
-- Nadawanie rangi Administratora (uruchom RAZ na konto)
-- ============================================================
-- 1. Wejdź w Supabase → Authentication → Users
-- 2. Znajdź swoje konto i skopiuj jego UUID (długi string typu
--    123e4567-e89b-12d3-a456-426614174000)
-- 3. Wklej UUID niżej, w miejsce 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA'
-- 4. Uruchom CAŁY plik (Run)
-- 5. Wyloguj się i zaloguj ponownie w aplikacji
-- ============================================================

do $$
declare
  -- Ta sama pułapka co w admin-revoke.sql: zmienna MUSI być `text`,
  -- bo przypisanie placeholdera do typu `uuid` wysypuje blok przed
  -- wykonaniem jakiegokolwiek `if`.
  v_admin_text text := 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA';
  v_admin_id   uuid;
begin
  if v_admin_text = 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA' then
    raise exception 'Wklej UUID uzytkownika w v_admin_text.';
  end if;

  begin
    v_admin_id := v_admin_text::uuid;
  exception
    when invalid_text_representation then
      raise exception 'To nie jest poprawny UUID: %. Oczekiwany format: 123e4567-e89b-12d3-a456-426614174000.', v_admin_text;
  end;

  update public.profiles set is_admin = true where id = v_admin_id;

  if not found then
    raise exception 'Brak profilu o id = %. Sprawdz UUID.', v_admin_id;
  end if;

  raise notice 'OK. Admin nadany dla %.', v_admin_id;
end $$;
