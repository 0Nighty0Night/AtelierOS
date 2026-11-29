-- ATELIER OS - Community
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Na końcu jest select pg_notify(...) – przeładowuje cache PostgREST,
-- więc jedno "Run" wystarczy (kolejne uruchomienia: Success, idempotentne).

-- =========================================================================
-- 1) email w profiles (dla wyszukiwania użytkowników)
-- =========================================================================
alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is null;

-- =========================================================================
-- 2) POSTS
-- =========================================================================
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  caption text,
  image_data text not null,
  skills_before jsonb not null default '[]'::jsonb,
  skills_after jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_user_id_idx on public.posts (user_id, created_at desc);

alter table public.posts enable row level security;

drop policy if exists "posts select all" on public.posts;
create policy "posts select all" on public.posts
  for select to authenticated using (true);

drop policy if exists "posts insert own" on public.posts;
create policy "posts insert own" on public.posts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "posts update own" on public.posts;
create policy "posts update own" on public.posts
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "posts delete own" on public.posts;
create policy "posts delete own" on public.posts
  for delete to authenticated using (auth.uid() = user_id);

revoke all on public.posts from anon;
revoke all on public.posts from authenticated;
grant select, insert, update, delete on table public.posts to authenticated;
grant select on table public.posts to anon;

drop policy if exists "posts anon deny" on public.posts;
create policy "posts anon deny" on public.posts
  for select to anon using (false);

-- =========================================================================
-- 3) Reload cache PostgREST
-- =========================================================================
select pg_notify('pgrst', 'reload schema');
