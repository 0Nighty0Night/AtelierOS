-- ATELIER OS - warstwa społeczna: polubienia, komentarze, znajomi, wiadomości, powiadomienia
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run. Idempotentne.

-- =========================================================================
-- 1) POLUBIENIA
-- =========================================================================
create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists post_likes_post_idx
  on public.post_likes (post_id, created_at);

-- =========================================================================
-- 2) KOMENTARZE
-- =========================================================================
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists post_comments_post_idx
  on public.post_comments (post_id, created_at);

-- =========================================================================
-- 3) ZNAJOMOŚCI
-- =========================================================================
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id),
  constraint friendships_pair_unique unique (requester_id, addressee_id)
);

create index if not exists friendships_requester_idx
  on public.friendships (requester_id);
create index if not exists friendships_addressee_idx
  on public.friendships (addressee_id);

-- =========================================================================
-- 4) WIADOMOŚCI
-- =========================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_pair_idx
  on public.messages (sender_id, recipient_id, created_at);

-- =========================================================================
-- 5) POWIADOMIENIA
-- =========================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  type text not null
    check (type in ('like', 'comment', 'friend_request', 'friend_accept', 'message')),
  post_id uuid references public.posts(id) on delete cascade,
  payload jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

-- =========================================================================
-- 6) RLS + GRANTS
-- =========================================================================
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.friendships enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

revoke all on public.post_likes from anon;
revoke all on public.post_comments from anon;
revoke all on public.friendships from anon;
revoke all on public.messages from anon;
revoke all on public.notifications from anon;

grant select, insert, update, delete on table public.post_likes to authenticated;
grant select, insert, update, delete on table public.post_comments to authenticated;
grant select, insert, update, delete on table public.friendships to authenticated;
grant select, insert, update, delete on table public.messages to authenticated;
grant select, insert, update, delete on table public.notifications to authenticated;

-- Polubienia: widoczne dla wszystkich zalogowanych, zapis tylko własny
drop policy if exists "likes read all" on public.post_likes;
create policy "likes read all" on public.post_likes
  for select to authenticated using (true);

drop policy if exists "likes insert own" on public.post_likes;
create policy "likes insert own" on public.post_likes
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "likes delete own" on public.post_likes;
create policy "likes delete own" on public.post_likes
  for delete to authenticated using (auth.uid() = user_id);

-- Komentarze: widoczne dla wszystkich, zapis i usuwanie własnych
drop policy if exists "comments read all" on public.post_comments;
create policy "comments read all" on public.post_comments
  for select to authenticated using (true);

drop policy if exists "comments insert own" on public.post_comments;
create policy "comments insert own" on public.post_comments
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "comments delete own" on public.post_comments;
create policy "comments delete own" on public.post_comments
  for delete to authenticated using (auth.uid() = user_id);

-- Znajomości: widzi tylko nadawca i odbiorca
drop policy if exists "friendships read own" on public.friendships;
create policy "friendships read own" on public.friendships
  for select to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "friendships insert own" on public.friendships;
create policy "friendships insert own" on public.friendships
  for insert to authenticated with check (auth.uid() = requester_id);

drop policy if exists "friendships update own" on public.friendships;
create policy "friendships update own" on public.friendships
  for update to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "friendships delete own" on public.friendships;
create policy "friendships delete own" on public.friendships
  for delete to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Wiadomości: tylko nadawca i odbiorca
drop policy if exists "messages read own" on public.messages;
create policy "messages read own" on public.messages
  for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "messages insert own" on public.messages;
create policy "messages insert own" on public.messages
  for insert to authenticated with check (auth.uid() = sender_id);

drop policy if exists "messages update recipient" on public.messages;
create policy "messages update recipient" on public.messages
  for update to authenticated
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

-- Powiadomienia: tylko odbiorca
drop policy if exists "notifications read own" on public.notifications;
create policy "notifications read own" on public.notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "notifications update own" on public.notifications;
create policy "notifications update own" on public.notifications
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notifications delete own" on public.notifications;
create policy "notifications delete own" on public.notifications
  for delete to authenticated using (auth.uid() = user_id);

-- Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
