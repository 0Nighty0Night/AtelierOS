-- #10 Referencje / mood board
--
-- UWAGA: przenumeruj nazwę pliku, jeśli w supabase/migrations/ istnieje już
-- migracja o numerze 0022 lub wyższym.
--
-- Tablice i pozycje są PRYWATNE — RLS dopuszcza wyłącznie właściciela,
-- tak jak przy dzienniku praktyki (#5).
--
-- Plik jest IDEMPOTENTNY — można go uruchomić wielokrotnie:
--   • `create table if not exists` (schema nie wywala się na drugim run),
--   • check constraint dokładany OSOBNYM `alter table … drop constraint
--     if exists … add constraint …` — gdyby leżał w `create table
--     if not exists`, przy ponownym uruchomieniu na tabeli utworzonej
--     starszą wersją migracji (bez named constraintu) nie zostałby
--     dołożony, bo całe `create table if not exists` jest wtedy noopem,
--   • `drop policy if exists … on …` przed każdym `create policy`
--     (`create policy` nie zna `if not exists` — to standardowy wzorzec
--     z `0001_init.sql`).

create table if not exists public.reference_boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text,
  created_at timestamptz not null default now()
);

create index if not exists reference_boards_user_created_idx
  on public.reference_boards (user_id, created_at desc);

create table if not exists public.reference_items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.reference_boards (id) on delete cascade,
  image_url text not null,
  source_url text,
  note text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- Sortowanie w obrębie tablicy (position rosnąco).
create index if not exists reference_items_board_position_idx
  on public.reference_items (board_id, position);

-- ---------------------------------------------------------------------------
-- Check constraint na `title` — dokładany osobnym `alter table`, bo
-- `create table if not exists` nie zmodyfikuje tabeli, która już istnieje
-- (np. utworzonej wcześniejszą wersją tej migracji, bez named constraintu).
-- Wzorzec: drop if exists → add — idempotentny i naprawia starsze schematy.
-- Nazwany constraint (`reference_boards_title_len`) zamiast nienazwanego —
-- nienazwane dostają losowe nazwy, trudne potem do usunięcia / audytu.
-- `trim()` (standard SQL) zamiast `btrim()` (postgres-specific) — spójne
-- z resztą repo, gdzie `btrim` się nie pojawia.
-- ---------------------------------------------------------------------------
alter table public.reference_boards
  drop constraint if exists reference_boards_title_len;
alter table public.reference_boards
  add constraint reference_boards_title_len
  check (char_length(trim(title)) between 1 and 120);

-- ---------------------------------------------------------------------------
-- Granty — jawnie tylko dla `authenticated`; anon dostaje zero (nawet select),
-- bo w tym module nie ma nic publicznego. `revoke all` na obu rolach
-- (idempotentnie, przed grantami) i selektywny grant potem — ten sam wzorzec
-- co w `0001_init.sql` dla `gallery_items` / `chat_messages`.
-- ---------------------------------------------------------------------------
revoke all on public.reference_boards from anon;
revoke all on public.reference_boards from authenticated;
revoke all on public.reference_items from anon;
revoke all on public.reference_items from authenticated;

grant select, insert, update, delete
  on table public.reference_boards to authenticated;
grant select, insert, update, delete
  on table public.reference_items to authenticated;

alter table public.reference_boards enable row level security;
alter table public.reference_items enable row level security;

-- ---- reference_boards: tylko właściciel ----
drop policy if exists "reference_boards select own" on public.reference_boards;
create policy "reference_boards select own" on public.reference_boards
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "reference_boards insert own" on public.reference_boards;
create policy "reference_boards insert own" on public.reference_boards
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "reference_boards update own" on public.reference_boards;
create policy "reference_boards update own" on public.reference_boards
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "reference_boards delete own" on public.reference_boards;
create policy "reference_boards delete own" on public.reference_boards
  for delete to authenticated using (user_id = auth.uid());

-- ---- reference_items: przez właściciela tablicy ----
drop policy if exists "reference_items select own" on public.reference_items;
create policy "reference_items select own" on public.reference_items
  for select to authenticated using (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );

drop policy if exists "reference_items insert own" on public.reference_items;
create policy "reference_items insert own" on public.reference_items
  for insert to authenticated with check (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );

drop policy if exists "reference_items update own" on public.reference_items;
create policy "reference_items update own" on public.reference_items
  for update to authenticated
  using (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );

drop policy if exists "reference_items delete own" on public.reference_items;
create policy "reference_items delete own" on public.reference_items
  for delete to authenticated using (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );
