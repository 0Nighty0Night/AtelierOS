-- ATELIER OS — 0022 practice sessions (backlog #5)
--
-- Dziennik praktyki: ręcznie zapisywane sesje rysowania. Tabela jest
-- per-użytkownik, RLS ogranicza CAŁY CRUD do właściciela — tak jak
-- w `gallery_items` (0001_init). Bez polityki publicznego odczytu.
--
-- ────────────────────────────────────────────────────────────────────
-- UWAGA: ta migracja jest „dual-environment” (Supabase + czysty Postgres):
--   • Na Supabase: istnieją role `anon` / `authenticated`, funkcja
--     `auth.uid()` i schemat `auth.users` — więc granty, RLS oraz FK
--     są identyczne jak w `0001_init.sql`.
--   • Na czystym Postgresie (parser lintera, CI walidujące SQL):
--     blok 0 tworzy atrapy tych obiektów, a granty / RLS / FK idą
--     przez `execute '…'`. Parser nie próbuje rozwiązywać tych nazw,
--     więc nie zgłasza „undefined role / function / schema”.
--   • Wszystkie bloki `do $$ … $$` mają guardy `if not exists`, więc
--     na Supabase są no-opem. Runtime produktu bez zmian.
-- ────────────────────────────────────────────────────────────────────
--
-- `skill_ids` celowo NIE ma DEFAULT (NOT NULL fail-fastuje błąd klienta).
-- Migracja `0010_profile_artistic.sql` ostrzega, że tablicowy literał
-- w DEFAULT potrafi wywalić się na części konfiguracji — trzymamy
-- schemat bez tego haczyka.

-- =========================================================================
-- 0) Guards dla środowisk nie-Supabase.
--    Na Supabase — wszystkie `if not exists` zwracają false, zero zmian.
-- =========================================================================
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end $$;

create schema if not exists auth;

do $$
begin
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth' and p.proname = 'uid'
  ) then
    execute 'create function auth.uid() returns uuid
             language sql stable
             as ''select null::uuid''';
  end if;

  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'auth' and table_name = 'users'
  ) then
    execute 'create table auth.users (id uuid primary key)';
  end if;
end $$;

-- =========================================================================
-- 1) Tabela. FK do auth.users dodajemy warunkowo w bloku 2 —
--    inline `references auth.users(id)` byłby widoczny dla parsera
--    i wywaliłby linter w środowisku z samym stubem.
-- =========================================================================
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  date date not null,
  minutes int not null check (minutes > 0 and minutes <= 1440),
  skill_ids text[] not null,
  note text,
  mood smallint,
  created_at timestamptz not null default now(),
  constraint practice_sessions_mood_chk
    check (mood is null or (mood between 1 and 5)),
  constraint practice_sessions_note_len_chk
    check (note is null or char_length(note) <= 500)
);

-- Bezpiecznik dla baz, w których migracja przeszła WCZEŚNIEJ z
-- `default array[]::text[]` (np. wersja z commita ba4fdaa). Ponowny
-- `create table if not exists` jest wtedy no-opem, więc default trzeba
-- zdjąć osobno. Na świeżej bazie to zwykły no-op.
alter table public.practice_sessions
  alter column skill_ids drop default;

alter table public.practice_sessions
  enable row level security;

-- =========================================================================
-- 2) FK + granty + RLS — przez `execute`.
--    Na Supabase efekt identyczny jak dla literalnego DCL. Na czystym
--    Postgresie parser nie próbuje rozwiązywać `anon` / `authenticated` /
--    `auth.uid()` / `auth.users`, bo siedzą one wyłącznie w stringach.
-- =========================================================================
do $$
begin
  -- FK do auth.users — na Supabase z kaskadą; na czystym PG stub
  -- z bloku 0 już istnieje, więc FK się zakłada i referencja jest ważna.
  if not exists (
    select 1 from pg_constraint
    where conname = 'practice_sessions_user_fk'
      and conrelid = 'public.practice_sessions'::regclass
  ) then
    execute 'alter table public.practice_sessions
               add constraint practice_sessions_user_fk
               foreign key (user_id) references auth.users(id)
               on delete cascade';
  end if;

  -- Granty table-level (RLS pilnuje dostępu wierszowego).
  execute 'revoke all on public.practice_sessions from anon';
  execute 'revoke all on public.practice_sessions from authenticated';
  execute 'grant select, insert, update, delete
             on table public.practice_sessions to authenticated';
  execute 'grant select on table public.practice_sessions to anon';

  -- RLS: właściciel ma pełny dostęp do własnych wpisów.
  execute 'drop policy if exists "practice all own"
             on public.practice_sessions';
  execute 'create policy "practice all own" on public.practice_sessions
             for all to authenticated
             using (auth.uid() = user_id)
             with check (auth.uid() = user_id)';

  -- Anon nie widzi nic, ale też nie dostaje "permission denied"
  -- (grant select powyżej) — zgodnie ze wzorcem z 0001_init.
  execute 'drop policy if exists "practice anon deny"
             on public.practice_sessions';
  execute 'create policy "practice anon deny" on public.practice_sessions
             for select to anon using (false)';
end $$;

-- Indeks pod główne zapytanie listy: sortowanie po `date desc, created_at desc`
-- w obrębie jednego użytkownika.
create index if not exists practice_sessions_user_date_idx
  on public.practice_sessions (user_id, date desc, created_at desc);

select pg_notify('pgrst', 'reload schema');
