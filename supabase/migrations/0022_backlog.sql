-- #8 Backlog „do narysowania"
--
-- Tabela pomysłów na prace (`backlog`). `position` jest sparse (co 100),
-- więc przeniesienie w DnD aktualizuje maksymalnie dwa wiersze — patrz
-- `reorderPositions()` w `src/lib/backlog.ts`.
--
-- Wzorzec 1:1 z `0001_init.sql`: RLS + table-level grants. Celowo NIE
-- używamy column-level grants — przy `RETURNING *` i przy wyścigu na
-- inicjalizacji sesji (rola `anon` przez chwilę) o wiele łatwiej złapać
-- „permission denied" niż przy klasycznym RLS. Dlatego `anon` dostaje
-- `grant select` + politykę `USING (false)`: dostaje pusty wynik, nie błąd.
--
-- `user_id` ma `default auth.uid()`, więc klient nie musi go przekazywać.
-- RLS `with check ((select auth.uid()) = user_id)` i tak wymusza własny wiersz.
--
-- Wydajność: we wszystkich politykach `auth.uid()` jest owinięte w
-- `(select auth.uid())` — Supabase linter (`auth_rls_initplan`) traktuje
-- wywołanie bezpośrednie jako re-evaluowane dla każdego wiersza. Z
-- podzapytaniem initplan oblicza je raz na zapytanie.
--
-- Idempotencja ograniczeń `CHECK`: siedzą w osobnym bloku `DO` zamiast
-- w `create table if not exists`. `create table if not exists` NIE
-- modyfikuje istniejącej tabeli, więc przy upgrade z wcześniejszych
-- wersji `0022` nazwane wersje `*_len_chk` nigdy by nie powstały — a
-- wcześniejsze podejście zostawiało auto-nazwane
-- `backlog_items_title_check` / `backlog_items_note_check`, które ten
-- blok najpierw porządkuje.
--
-- Plik jest idempotentny (`create table if not exists` + `alter table if
-- exists` + `drop policy if exists`). Nadpisuje wcześniejsze wersje 0022
-- — dropuje nazwy polityk z pierwszego podejścia
-- (`backlog_items_select/insert/update/delete`).
--
-- UWAGA: jeśli `0022_*` jest już zajęte w katalogu migracji, podmień numer
-- pliku przed uruchomieniem. Wklej CAŁOŚĆ w Supabase → SQL Editor → Run.

-- =========================================================================
-- 1) TABELA
-- =========================================================================
create table if not exists public.backlog_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null,
  note        text,
  position    integer not null default 100,
  pinned      boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- =========================================================================
-- 2) OGRANICZENIA (CHECK) — idempotentnie, także przy upgrade z
--    wcześniejszych wersji 0022 (patrz nagłówek).
-- =========================================================================
do $$
begin
  -- Porządek po pierwszym podejściu: auto-nazwane CHECK-i.
  -- Na czystej bazie oba `drop … if exists` są zwykłymi no-opami.
  alter table public.backlog_items
    drop constraint if exists backlog_items_title_check;
  alter table public.backlog_items
    drop constraint if exists backlog_items_note_check;

  if not exists (
    select 1 from pg_constraint
    where conname = 'backlog_items_title_len_chk'
      and conrelid = 'public.backlog_items'::regclass
  ) then
    alter table public.backlog_items
      add constraint backlog_items_title_len_chk
      check (char_length(title) between 1 and 200);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'backlog_items_note_len_chk'
      and conrelid = 'public.backlog_items'::regclass
  ) then
    alter table public.backlog_items
      add constraint backlog_items_note_len_chk
      check (note is null or char_length(note) <= 2000);
  end if;
end $$;

create index if not exists backlog_items_user_order_idx
  on public.backlog_items (user_id, pinned desc, position asc, created_at asc);

-- =========================================================================
-- 3) RLS ENABLE
-- =========================================================================
alter table if exists public.backlog_items enable row level security;

-- =========================================================================
-- 4) GRANTS — table-level (RLS pilnuje dostępu wierszowego)
-- =========================================================================
revoke all on public.backlog_items from anon;
revoke all on public.backlog_items from authenticated;

grant select, insert, update, delete on table public.backlog_items to authenticated;

-- Defensywny grant: wyścig przy inicjalizacji sesji kończy się pustym
-- wynikiem (RLS USING false), a nie „permission denied for table
-- backlog_items". Ten sam pattern co `gallery_items` / `profiles` w 0001.
grant select on table public.backlog_items to anon;

-- =========================================================================
-- 5) POLICIES — drop wszystkich znanych wersji (idempotencja + upgrade)
-- =========================================================================
drop policy if exists "backlog all own"          on public.backlog_items;
drop policy if exists "backlog anon deny"        on public.backlog_items;
drop policy if exists "backlog_items_select"     on public.backlog_items;
drop policy if exists "backlog_items_insert"     on public.backlog_items;
drop policy if exists "backlog_items_update"     on public.backlog_items;
drop policy if exists "backlog_items_delete"     on public.backlog_items;
drop policy if exists "backlog select own"       on public.backlog_items;
drop policy if exists "backlog insert own"       on public.backlog_items;
drop policy if exists "backlog update own"       on public.backlog_items;
drop policy if exists "backlog delete own"       on public.backlog_items;

-- Authenticated: SELECT własnych wierszy.
create policy "backlog select own" on public.backlog_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Authenticated: INSERT — tylko własne wiersze.
create policy "backlog insert own" on public.backlog_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Authenticated: UPDATE — tylko własne wiersze (USING + WITH CHECK,
-- bo UPDATE może zmieniać `user_id`).
create policy "backlog update own" on public.backlog_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Authenticated: DELETE — tylko własne wiersze.
create policy "backlog delete own" on public.backlog_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS dla anon: twarde „false". Anon nie widzi NIC, ale też nie dostaje
-- „permission denied" (dzięki grantowi select powyżej).
create policy "backlog anon deny" on public.backlog_items
  for select to anon using (false);

-- =========================================================================
-- 6) PostgREST schema cache
-- =========================================================================
-- PostgREST trzyma własny cache schematu. `pg_notify` wymusza jego
-- odświeżenie od razu po migracji — bez tego typowy objaw to 404 na
-- `public.backlog_items` przez kilka(naście) sekund (jak w 0010).
select pg_notify('pgrst', 'reload schema');
