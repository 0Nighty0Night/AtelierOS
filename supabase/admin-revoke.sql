-- ============================================================
-- Odbieranie rangi Administratora
-- ============================================================
-- Analogicznie do admin-grant.sql — wklej UUID, uruchom plik.
-- is_admin ustawione na false. Idempotentne.
-- ============================================================

do $$
declare
  -- Trzymamy wklejony tekst jako `text`, a nie `uuid`. Deklaracja
  -- `v_admin_id uuid := 'WPISZ_TUTAJ_UUID_UZYTKOWNIKA'` wywaliłaby się
  -- na rzutowaniu ZANIM zdążyłoby zadziałać zabezpieczenie przed
  -- placeholderem (wartość domyślna jest ewaluowana przy wejściu do bloku).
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

  update public.profiles set is_admin = false where id = v_admin_id;

  if not found then
    raise exception 'Brak profilu o id = %. Sprawdz UUID.', v_admin_id;
  end if;

  raise notice 'OK. Admin odebrany dla %.', v_admin_id;
end $$;
