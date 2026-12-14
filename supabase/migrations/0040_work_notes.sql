-- #13 Adnotacje na marginesie: notatki do pracy z krytyki, opcjonalnie
-- zakotwiczone w punkcie obrazu (% szerokości/wysokości), z odpowiedziami.
-- Zapis tylko przez route handler (service_role) — klient ma wyłącznie SELECT.
create table if not exists public.work_notes (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.community_works(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.work_notes(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  anchor_x numeric check (anchor_x between 0 and 100),
  anchor_y numeric check (anchor_y between 0 and 100),
  created_at timestamptz not null default now(),
  constraint work_notes_anchor_pair check ((anchor_x is null) = (anchor_y is null)),
  constraint work_notes_reply_no_anchor check (parent_id is null or anchor_x is null)
);
create index if not exists work_notes_work_idx on public.work_notes (work_id, created_at);

alter table public.work_notes enable row level security;
revoke all on public.work_notes from anon;
revoke all on public.work_notes from authenticated;
grant select on public.work_notes to authenticated;

drop policy if exists "work_notes read" on public.work_notes;
create policy "work_notes read" on public.work_notes
  for select to authenticated using (true);

select pg_notify('pgrst', 'reload schema');
