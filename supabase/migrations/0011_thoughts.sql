-- ATELIER OS — 0011 thoughts ("myśli" jak notatki na Messengerze/Instagramie)
-- Jedna aktywna myśl na użytkownika, wygasa po 24 h od publikacji.
-- Safe to re-run. Wymaga 0001_init (auth.users) + 0009_social (friendships).

create table if not exists public.thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  constraint thoughts_content_length_chk
    check (char_length(content) between 1 and 200)
);

-- `create table if not exists` NIE dokłada constraintu, jeśli tabela już
-- istniała (np. po wcześniejszym, niepełnym uruchomieniu). Dopinamy go
-- osobno, idempotentnie, żeby ponowny Run nie kończył się błędem.
alter table public.thoughts
  drop constraint if exists thoughts_content_length_chk;
alter table public.thoughts
  add constraint thoughts_content_length_chk
  check (char_length(content) between 1 and 200);

create index if not exists thoughts_user_created_idx
  on public.thoughts (user_id, created_at desc);
create index if not exists thoughts_expires_idx
  on public.thoughts (expires_at);

alter table public.thoughts enable row level security;

revoke all on table public.thoughts from anon;
revoke all on table public.thoughts from authenticated;
grant select, insert, update, delete on table public.thoughts to authenticated;
grant select on table public.thoughts to anon;

-- Zapis/odczyt własnej myśli po stronie klienta.
drop policy if exists "thoughts all own" on public.thoughts;
create policy "thoughts all own" on public.thoughts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Myśli znajomych czytamy wyłącznie przez /api/thoughts (service client),
-- więc anon nie dostaje niczego — tylko bezpieczny pusty wynik.
drop policy if exists "thoughts anon deny" on public.thoughts;
create policy "thoughts anon deny" on public.thoughts
  for select to anon using (false);

select pg_notify('pgrst', 'reload schema');
