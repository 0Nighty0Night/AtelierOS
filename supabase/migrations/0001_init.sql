-- ATELIER OS - Supabase schema (kompletna migracja, wersja table-level grants)
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Bezpieczeństwo realizujemy przez RLS, nie przez column-level grants.
-- Dzięki temu unikamy "permission denied for table profiles" przy RETURNING *
-- oraz wtedy, gdy rolą jest anon (wyścig przy inicjalizacji sesji).

-- =========================================================================
-- 1) PROFILES
-- =========================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  bio text,
  avatar_url text,
  banner_url text,
  gemini_api_key_encrypted text,
  gemini_model text not null default 'gemini-2.5-flash',
  theme_id text not null default 'atelier',
  custom_theme jsonb not null default '{"primary":"#8a6a3a","accent":"#c97a52","mode":"dark"}'::jsonb,
  custom_tokens jsonb,
  skills jsonb not null default '[]'::jsonb,
  streak_count int not null default 0,
  streak_last_date text not null default '',
  mentor_status text not null default 'offline',
  activation_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;

alter table public.profiles enable row level security;

-- =========================================================================
-- 2) GRANTS — table-level (RLS pilnuje dostępu wierszowego)
-- =========================================================================
-- Czyszczenie starych grantów, zarówno tabelowych, jak i kolumnowych.
revoke all on public.profiles from anon;
revoke all on public.profiles from authenticated;

grant select, insert, update on table public.profiles to authenticated;

-- anon dostaje SELECT, aby wyścig przy inicjalizacji sesji kończył się
-- pustym wynikiem (RLS USING false), a nie "permission denied".
grant select on table public.profiles to anon;

-- =========================================================================
-- 3) RLS POLICIES (authenticated, oparte o auth.uid() = id)
-- =========================================================================
drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- RLS dla anon: twarde "false". Anon nie widzi NIC, ale też nie dostaje
-- "permission denied" (dzięki grant select powyżej).
drop policy if exists "profiles anon deny" on public.profiles;
create policy "profiles anon deny" on public.profiles
  for select to anon using (false);

-- =========================================================================
-- 4) GALLERY
-- =========================================================================
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  data_url text not null,
  created_at timestamptz not null default now()
);

alter table public.gallery_items enable row level security;

revoke all on public.gallery_items from anon;
revoke all on public.gallery_items from authenticated;
grant select, insert, update, delete on table public.gallery_items to authenticated;
grant select on table public.gallery_items to anon;

drop policy if exists "gallery all own" on public.gallery_items;
create policy "gallery all own" on public.gallery_items
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "gallery anon deny" on public.gallery_items;
create policy "gallery anon deny" on public.gallery_items
  for select to anon using (false);

-- =========================================================================
-- 5) CHAT MESSAGES
-- =========================================================================
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null default '',
  images jsonb,
  created_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

revoke all on public.chat_messages from anon;
revoke all on public.chat_messages from authenticated;
grant select, insert, update, delete on table public.chat_messages to authenticated;
grant select on table public.chat_messages to anon;

drop policy if exists "chats all own" on public.chat_messages;
create policy "chats all own" on public.chat_messages
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "chats anon deny" on public.chat_messages;
create policy "chats anon deny" on public.chat_messages
  for select to anon using (false);

create index if not exists chat_messages_user_created_idx
  on public.chat_messages (user_id, created_at);

-- =========================================================================
-- 6) BACKFILL
-- =========================================================================
insert into public.profiles (id)
select u.id
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);
