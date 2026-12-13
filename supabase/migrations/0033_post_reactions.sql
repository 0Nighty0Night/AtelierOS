-- 0033_post_reactions.sql
--
-- Reakcje-pieczątki (backlog #12): ✦ zachwyt (spark), ❦ piękno (leaf),
-- ✍ inspiruje (pen). Jedna pieczątka danego rodzaju na osobę i pracę.
-- Działają OBOK serduszka (post_likes), które dalej zasila sortowanie
-- „Gorące" i powiadomienia.
--
-- Zapis wyłącznie przez POST /api/posts/[id]/react (service_role, ban-check,
-- rate-limit) — klient ma tylko odczyt (zasada z CLAUDE.md).

create table if not exists public.post_reactions (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('spark', 'leaf', 'pen')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);

create index if not exists post_reactions_post_idx
  on public.post_reactions (post_id);

alter table public.post_reactions enable row level security;

drop policy if exists "post_reactions read all" on public.post_reactions;
create policy "post_reactions read all" on public.post_reactions
  for select to authenticated
  using (true);

revoke all on public.post_reactions from anon;
revoke insert, update, delete on public.post_reactions from authenticated;

select pg_notify('pgrst', 'reload schema');
