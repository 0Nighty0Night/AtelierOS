-- ATELIER OS - Supabase schema
-- Wklej całość w Supabase -> SQL Editor -> Run.
-- UWAGA: część instrukcji (ROW LEVEL SECURITY, CREATE POLICY, klauzule
-- "using ... with check", jsonb, GRANT kolumnowe, referencja auth.users)
-- nie jest rozumiana przez generyczne lintery SQL - to normalne dla Supabase.
-- Plik jest w .sqlfluffignore, aby Aider/sqlfluff nie zgłaszał false positives.
-- Migracja jest idempotentna: create table if not exists + backfill na końcu.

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

-- Trigger: updated_at
create or replace function public.tg_profiles_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.tg_profiles_updated_at();

-- Trigger: auto-utworzenie profilu z zerowymi paskami
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, skills) values (
    new.id,
    '[
      {"key":"anatomy","label":"Anatomia i proporcje","value":0},
      {"key":"pose","label":"Poza, ruch i gest","value":0},
      {"key":"line","label":"Linia i cleanup","value":0},
      {"key":"color","label":"Kolor i klimat","value":0},
      {"key":"light","label":"Światłocień i bryła","value":0},
      {"key":"detail","label":"Detal, ubiór i styl","value":0}
    ]'::jsonb
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- BACKFILL: profile dla użytkowników utworzonych przed migracją
insert into public.profiles (id, skills)
select
  u.id,
  '[
    {"key":"anatomy","label":"Anatomia i proporcje","value":0},
    {"key":"pose","label":"Poza, ruch i gest","value":0},
    {"key":"line","label":"Linia i cleanup","value":0},
    {"key":"color","label":"Kolor i klimat","value":0},
    {"key":"light","label":"Światłocień i bryła","value":0},
    {"key":"detail","label":"Detal, ubiór i styl","value":0}
  ]'::jsonb
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- Przeładowanie cache PostgREST, żeby API natychmiast widziało nowe tabele
notify pgrst, 'reload schema';
