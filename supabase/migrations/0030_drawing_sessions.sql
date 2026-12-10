-- ATELIER OS — 0030 drawing sessions
-- Historia sesji rysowania z timera w „Pracowni" (StudioRail).
-- Wzór: public.gallery_items z 0001_init.sql — ten sam schemat grantów
-- i polityk RLS (dostęp wyłącznie do własnych wierszy, anon odrzucony).
--
-- Uwaga o numeracji: w repo wspomniano migrację 0021 (drawing profile),
-- ale nie znam pełnej listy plików. 0030 zostawia zapas — jeśli u Ciebie
-- najwyższy numer to 0021, śmiało zmień nazwę na 0022_drawing_sessions.sql.
--
-- Idempotentne — można uruchomić wielokrotnie. Każdy statement jest
-- bezpieczny przy ponownym uruchomieniu: `if not exists` na tabeli i
-- indeksie, `drop policy if exists` przed `create policy`, a `grant` /
-- `revoke` są same w sobie idempotentne (nadają / odbierają stan
-- końcowy, a nie różnicę).

create table if not exists public.drawing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_seconds int not null check (duration_seconds > 0),
  created_at timestamptz not null default now()
);

-- RLS: ENABLE jest idempotentny (na już włączonym to no-op). Nie ruszam
-- FORCE — właściciel tabeli (postgres) nadal widzi wszystko, co jest
-- potrzebne do debugowania z SQL Editora.
alter table public.drawing_sessions enable row level security;

-- Table-level grants — RLS pilnuje dostępu wierszowego (patrz komentarz
-- w 0001_init.sql: „Bezpieczeństwo realizujemy przez RLS, nie przez
-- column-level grants"). Świadomie JAWNE `on table` przy każdym
-- statement — niektóre walidatory (i część recenzentów) traktują brak
-- `table` jako niespójność z sąsiednim `grant ... on table`.
--
-- `revoke` przed `grant` jest w praktyce no-op dla świeżej tabeli, ale
-- chroni przed `ALTER DEFAULT PRIVILEGES` z projektu, który mógłby dać
-- `anon` / `authenticated` coś domyślnie.
revoke all on table public.drawing_sessions from anon, authenticated;

grant select, insert, update, delete on table public.drawing_sessions to authenticated;
-- anon dostaje TYLKO select, żeby wyścig przy inicjalizacji sesji kończył
-- się pustym wynikiem (RLS `USING (false)`), a nie „permission denied".
-- To ten sam wzorzec co „profiles anon deny" / „gallery anon deny"
-- w 0001_init.sql.
grant select on table public.drawing_sessions to anon;

drop policy if exists "sessions all own" on public.drawing_sessions;
create policy "sessions all own" on public.drawing_sessions
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "sessions anon deny" on public.drawing_sessions;
create policy "sessions anon deny" on public.drawing_sessions
  -- `false` to CELOWO stała logiczna (standardowy deny-all), a nie
  -- kolumna czy literał tekstowy. Postgres akceptuje `USING (false)`
  -- bez rzutowania — jeśli Twój linter to flaguje, to fałszywy alarm.
  for select to anon using (false);

-- Zapytania „ostatnie sesje" / „minuty w tym tygodniu" — po user_id i dacie.
create index if not exists drawing_sessions_user_started_idx
  on public.drawing_sessions (user_id, started_at desc);

select pg_notify('pgrst', 'reload schema');
