-- ============================================================
-- ATELIER OS — 0025 follows ban + trigger UPDATE
-- ============================================================
-- Uzupełnia egzekwowanie bana o dwie luki potwierdzone w audycie
-- (docs/atelier-os-community-plan.md, Sektor 7.4):
--
--   1) `public.follows` NIE ma triggera `enforce_not_banned`, a jej
--      polityka INSERT nie sprawdza `is_current_user_banned()`.
--      Efekt: zbanowany może obserwować dowolnego użytkownika przez
--      `follows-client.ts` → `toggleFollow()` (direct INSERT z klienta).
--      To JEDYNA tabela w module Społeczność z nieegzekwowanym banem
--      w warstwie bazy — `posts`, `post_comments`, `messages`,
--      `thoughts`, `gallery_items` i `chat_group_messages` mają trigger
--      z 0020_ban_enforcement.sql, a `post_likes` i `friendships` mają
--      ban-check w warstwie API.
--
--   2) Trigger `enforce_not_banned` na `posts` i `post_comments` działa
--      tylko na `before insert`. Zbanowany autor może dalej edytować
--      własne posty / komentarze przez `UPDATE` (`updatePostCaption`).
--      Nie jest to eskalacja uprawnień, ale cichy wyłom — warto go
--      zamknąć przy okazji.
--
-- Wymaga: 0016_admin.sql (kolumny is_banned, funkcja enforce_not_banned),
--         0020_ban_enforcement.sql (funkcja is_current_user_banned),
--         0022_follows.sql (tabela follows + polityki).
--
-- Idempotentne — można uruchomić wielokrotnie.
-- ============================================================

-- =========================================================================
-- 1) Sanity check: potrzebne funkcje i tabela muszą istnieć
--
--    Bez tego migracja wywaliłaby się na `drop trigger` / `create policy`
--    z mniej czytelnym błędem, gdy uruchamiasz ją na świeżej bazie bez
--    0016 / 0020 / 0022.
-- =========================================================================
do $$
begin
  if to_regprocedure('public.enforce_not_banned()') is null then
    raise exception
      'Brak funkcji public.enforce_not_banned(). Uruchom najpierw 0016_admin.sql / 0020_ban_enforcement.sql.';
  end if;
  if to_regprocedure('public.is_current_user_banned()') is null then
    raise exception
      'Brak funkcji public.is_current_user_banned(). Uruchom najpierw 0020_ban_enforcement.sql.';
  end if;
  if to_regclass('public.follows') is null then
    raise exception
      'Brak tabeli public.follows. Uruchom najpierw 0022_follows.sql.';
  end if;
end $$;

-- =========================================================================
-- 2) Trigger na `follows` — blokuje INSERT przy zbanowanym
--
--    DELETE zostawiamy nietknięte: zbanowany usuwający własną obserwację
--    jest nieszkodliwy (nie eskaluje uprawnień, nie wysyła notyfikacji,
--    nie wpływa na cudze dane). Trigger `enforce_not_banned` zwraca `new`,
--    więc semantycznie nadaje się pod INSERT i UPDATE — ale nie pod
--    DELETE (dla DELETE nie ma `new`).
--
--    Nazwa triggera (`trg_block_banned`) spójna z 0016 i 0020 — triggery
--    są per-tabela, więc nie koliduje z tymi samymi nazwami na `posts`
--    i `post_comments`.
-- =========================================================================
drop trigger if exists trg_block_banned on public.follows;
create trigger trg_block_banned
  before insert on public.follows
  for each row execute function public.enforce_not_banned();

-- =========================================================================
-- 3) RLS na `follows` — belt + suspenders
--
--    Trigger wyżej łapie klienta użytkownika (w kontekście INSERT-u
--    z klienta `auth.uid()` jest znane). Polityka RLS blokuje dodatkowo
--    wszelkie inne ścieżki INSERT-u, które mogłyby ominąć trigger (np.
--    przyszłe wersje endpointów wołane pod `auth.uid()` — trigger działa
--    tylko z `enforce_not_banned`, ale każdy nowy trigger na tabeli
--    mógłby nieść inny warunek).
--
--    Wzorzec skopiowany z 0020_ban_enforcement.sql (posts / post_comments).
--    Stara wersja polityki (`follower_id = auth.uid()` bez warunku bana)
--    była w 0022_follows.sql.
-- =========================================================================
drop policy if exists "follows insert own" on public.follows;
create policy "follows insert own" on public.follows
  for insert to authenticated
  with check (
    follower_id = auth.uid()
    and not public.is_current_user_banned()
  );

-- =========================================================================
-- 4) `posts` i `post_comments` — trigger też na UPDATE
--
--    Domknięcie luki z punktu 2 w komentarzu nagłówka. Trigger jest
--    `for each row`, więc `before insert or update` pokrywa oba warianty
--    jedną instancją. Funkcja `enforce_not_banned` zwraca `new` w obu
--    przypadkach — dla INSERT i dla UPDATE to jest poprawna semantyka.
--
--    Guard `to_regclass` czyni migrację odporną na kolejność — jeśli
--    `posts` lub `post_comments` nie istnieją, sekcja po prostu się
--    pominie (nie wywali całości).
-- =========================================================================
do $$
declare
  tbl text;
  tables text[] := array['posts', 'post_comments'];
begin
  foreach tbl in array tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format('drop trigger if exists trg_block_banned on public.%I', tbl);
      execute format(
        'create trigger trg_block_banned before insert or update on public.%I '
        || 'for each row execute function public.enforce_not_banned()',
        tbl
      );
    end if;
  end loop;
end $$;

-- =========================================================================
-- RELOAD SCHEMATU POSTGREST
-- =========================================================================
select pg_notify('pgrst', 'reload schema');
