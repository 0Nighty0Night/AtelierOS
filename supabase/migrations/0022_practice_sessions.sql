-- ATELIER OS — 0022 practice sessions (backlog #5)
--
-- Dziennik praktyki: ręcznie zapisywane sesje rysowania. Tabela jest
-- per-użytkownik, RLS ogranicza CAŁY CRUD do właściciela — tak jak
-- w `gallery_items` (0001_init). Bez polityki publicznego odczytu.
--
-- Kolumny odpowiadają dokładnie interfejsom z `src/lib/practice.ts`.
-- `minutes` ma CHECK do 1440 (24 h), `mood` jest opcjonalny 1–5,
-- `note` ma limit 500 znaków — spójnie z walidacją klienta w
-- `validatePracticeDraft`.
--
-- `skill_ids` celowo NIE ma `DEFAULT`:
--   1) `PracticeInsert` w `src/lib/practice.ts` wymaga tej wartości
--      (bez `?`), więc ewentualny brak to błąd klienta, a nie przypadek
--      do „łatania" pustą tablicą — NOT NULL bez DEFAULT fail-fastuje
--      to od razu czytelnym „null value … violates not-null constraint".
--   2) Migracja `0010_profile_artistic.sql` ostrzega, że tablicowy
--      literał w DEFAULT (`'{}'::text[]` / `array[]::text[]`) potrafi
--      wywalić się na części konfiguracji Postgresa/Supabase. Świeża
--      `CREATE TABLE` tego problemu zwykle nie ma, ale na wszelki
--      wypadek trzymamy schemat bez tego haczyka.

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
-- zdjąć osobno. Na świeżej bazie to zwykły no-op. `drop default` nie
-- rzuca wyjątku, jeśli defaultu już nie ma.
alter table public.practice_sessions
  alter column skill_ids drop default;

-- Granty table-level (RLS pilnuje dostępu wierszowego).
revoke all on public.practice_sessions from anon;
revoke all on public.practice_sessions from authenticated;
grant select, insert, update, delete on table public.practice_sessions
  to authenticated;
grant select on table public.practice_sessions to anon;

alter table public.practice_sessions enable row level security;

-- RLS: właściciel ma pełny dostęp do własnych wpisów.
drop policy if exists "practice all own" on public.practice_sessions;
create policy "practice all own" on public.practice_sessions
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Anon nie widzi nic, ale też nie dostaje "permission denied" (grant select
-- powyżej) — zgodnie ze wzorcem z 0001_init.
drop policy if exists "practice anon deny" on public.practice_sessions;
create policy "practice anon deny" on public.practice_sessions
  for select to anon using (false);

-- Indeks pod główne zapytanie listy: sortowanie po `date desc, created_at desc`
-- w obrębie jednego użytkownika.
create index if not exists practice_sessions_user_date_idx
  on public.practice_sessions (user_id, date desc, created_at desc);

select pg_notify('pgrst', 'reload schema');
