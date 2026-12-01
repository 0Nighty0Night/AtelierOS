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
  v_admin_id uuid := 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA';
begin
  if v_admin_id::text = 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA' then
    raise exception 'Wklej UUID uzytkownika w v_admin_id.';
  end if;

  update public.profiles set is_admin = true where id = v_admin_id;

  if not found then
    raise exception 'Brak profilu o id = %. Sprawdz UUID.', v_admin_id;
  end if;

  raise notice 'OK. Admin nadany dla %.', v_admin_id;
end $$;
