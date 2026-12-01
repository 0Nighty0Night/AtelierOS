-- ============================================================
-- Odbieranie rangi Administratora
-- ============================================================
-- Analogicznie do admin-grant.sql — wklej UUID, uruchom plik.
-- is_admin ustawione na false. Idempotentne.
-- ============================================================

do $$
declare
  v_admin_id uuid := 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA';
begin
  if v_admin_id::text = 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA' then
    raise exception 'Wklej UUID uzytkownika w v_admin_id.';
  end if;

  update public.profiles set is_admin = false where id = v_admin_id;

  if not found then
    raise exception 'Brak profilu o id = %. Sprawdz UUID.', v_admin_id;
  end if;

  raise notice 'OK. Admin odebrany dla %.', v_admin_id;
end $$;
