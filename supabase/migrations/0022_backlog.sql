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
-- RLS `with check (auth.uid() = user_id)` i tak wymusza własny wiersz.
--
-- Plik jest idempotentny (`create table if not exists` + `drop policy
-- if exists`) — można go uruchomić wielokrotnie.
--
-- UWAGA: jeśli `0022_*` jest już zajęte w katalogu migracji, podmień numer
-- pliku przed uruchomieniem. Wklej CAŁOŚĆ w Supabase → SQL Editor → Run.

create table if not exists public.backlog_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  note        text check (note is null or char_length(note) <= 2000),
  position    integer not null default 100,
  pinned      boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists backlog_items_user_order_idx
  on public.backlog_items (user_id, pinned desc, position asc, created_at asc);

alter table public.backlog_items enable row level security;

-- =========================================================================
-- GRANTS — table-level (RLS pilnuje dostępu wierszowego)
-- =========================================================================
revoke all on public.backlog_items from anon;
revoke all on public.backlog_items from authenticated;

grant select, insert, update, delete on table public.backlog_items to authenticated;

-- Defensywny grant: wyścig przy inicjalizacji sesji kończy się pustym
-- wynikiem (RLS USING false), a nie „permission denied for table
-- backlog_items". Ten sam pattern co `gallery_items` / `profiles` w 0001.
grant select on table public.backlog_items to anon;

-- =========================================================================
-- RLS POLICIES (authenticated, oparte o auth.uid() = user_id)
-- =========================================================================
drop policy if exists "backlog all own" on public.backlog_items;
create policy "backlog all own" on public.backlog_items
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS dla anon: twarde „false". Anon nie widzi NIC, ale też nie dostaje
-- „permission denied" (dzięki grantowi select powyżej).
drop policy if exists "backlog anon deny" on public.backlog_items;
create policy "backlog anon deny" on public.backlog_items
  for select to anon using (false);

-- PostgREST trzyma własny cache schematu. `pg_notify` wymusza jego
-- odświeżenie od razu po migracji — bez tego typowy objaw to 404 na
-- `public.backlog_items` przez kilka(naście) sekund (jak w 0010).
select pg_notify('pgrst', 'reload schema');
