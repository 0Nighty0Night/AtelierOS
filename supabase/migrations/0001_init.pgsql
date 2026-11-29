-- ATELIER OS - Supabase schema
-- Wklej całość w Supabase -> SQL Editor -> Run.
-- Migracja jest idempotentna (create table if not exists + backfill).
-- UWAGA: celowo NIE zawiera CREATE FUNCTION / CREATE TRIGGER.
-- Supabase SQL Editor waliduje plik parserem (sqlparser-rs), który nie
-- obsługuje "CREATE OR REPLACE FUNCTION ... $$ ... $$".
-- Auto-tworzenie profilu robi aplikacja przez upsert przy pierwszym zapisie.
-- Przeładowanie cache PostgREST odbywa się przez "select pg_notify(...)"
-- (gołe "notify" SQL Editor odrzuca jako "Expected: an SQL statement").

-- Profiles (1:1 z auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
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

alter table public.profiles enable row level security;

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles for insert to authenticated with check (auth.uid() = id);

-- Column-level grant: ukrywamy zaszyfrowany klucz przed rolą authenticated
revoke all on public.profiles from authenticated;
grant select (id, display_name, gemini_model, theme_id, custom_theme, custom_tokens, skills, streak_count, streak_last_date, mentor_status, activation_date, created_at, updated_at) on public.profiles to authenticated;
grant insert (id, display_name, gemini_model, theme_id, custom_theme, custom_tokens, skills, streak_count, streak_last_date, mentor_status, activation_date) on public.profiles to authenticated;
grant update (display_name, gemini_model, theme_id, custom_theme, custom_tokens, skills, streak_count, streak_last_date, mentor_status, activation_date) on public.profiles to authenticated;

-- Gallery
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  data_url text not null,
  created_at timestamptz not null default now()
);

alter table public.gallery_items enable row level security;

drop policy if exists "gallery all own" on public.gallery_items;
create policy "gallery all own" on public.gallery_items for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Chat messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null default '',
  images jsonb,
  created_at timestamptz not null default now()
);

alter table public.chat_messages enable row level security;

drop policy if exists "chats all own" on public.chat_messages;
create policy "chats all own" on public.chat_messages for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists chat_messages_user_created_idx on public.chat_messages (user_id, created_at);

-- BACKFILL: profile dla użytkowników utworzonych przed migracją
insert into public.profiles (id)
select u.id
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- Przeładowanie cache PostgREST (składnia SELECT — "notify" jako gołe polecenie
-- jest odrzucane przez SQL Editor Supabase)
select pg_notify('pgrst', 'reload schema');
