-- #10 Referencje / mood board
--
-- UWAGA: przenumeruj nazwę pliku, jeśli w supabase/migrations/ istnieje już
-- migracja o numerze 0022 lub wyższym.
--
-- Tablice i pozycje są PRYWATNE — RLS dopuszcza wyłącznie właściciela,
-- tak jak przy dzienniku praktyki (#5).

create table if not exists public.reference_boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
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

create index if not exists reference_items_board_position_idx
  on public.reference_items (board_id, position);

alter table public.reference_boards enable row level security;
alter table public.reference_items enable row level security;

-- ---- reference_boards: tylko właściciel ----
create policy "reference_boards select own"
  on public.reference_boards for select
  using (user_id = auth.uid());

create policy "reference_boards insert own"
  on public.reference_boards for insert
  with check (user_id = auth.uid());

create policy "reference_boards update own"
  on public.reference_boards for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "reference_boards delete own"
  on public.reference_boards for delete
  using (user_id = auth.uid());

-- ---- reference_items: przez właściciela tablicy ----
create policy "reference_items select own"
  on public.reference_items for select
  using (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );

create policy "reference_items insert own"
  on public.reference_items for insert
  with check (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );

create policy "reference_items update own"
  on public.reference_items for update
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

create policy "reference_items delete own"
  on public.reference_items for delete
  using (
    exists (
      select 1 from public.reference_boards b
      where b.id = reference_items.board_id and b.user_id = auth.uid()
    )
  );
