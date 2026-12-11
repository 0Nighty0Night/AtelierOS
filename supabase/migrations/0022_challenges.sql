-- Migracja 0022 - wyzwania 30-dniowe (backlog #9).
--
-- UWAGA: jeśli w supabase/migrations/ jest już plik z numerem 0022,
-- zmień nazwę tego pliku przed commitem (np. 0023_challenges.sql).
--
-- Zmiany:
--   • public.challenges         - lista wyzwań (widoczna dla zalogowanych),
--   • public.challenge_progress - odhaczone dni per użytkownik (tylko właściciel),
--   • RLS na obu tabelach + polityki select/insert/delete.

create table if not exists public.challenges (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  days        int  not null check (days >= 1 and days <= 366),
  starts_at   date not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

comment on column public.challenges.slug is
  'Klucz i18n - buduje dynamiczne klucze challenge.<slug>.title i challenge.<slug>.description.';

create table if not exists public.challenge_progress (
  challenge_id uuid not null
    references public.challenges(id) on delete cascade,
  user_id      uuid not null
    references auth.users(id) on delete cascade,
  day          int  not null check (day >= 1),
  done_at      timestamptz not null default now(),
  primary key (challenge_id, user_id, day)
);

create index if not exists challenge_progress_user_idx
  on public.challenge_progress (user_id);

alter table public.challenges          enable row level security;
alter table public.challenge_progress  enable row level security;

-- Lista wyzwań: wszyscy zalogowani czytają wszystkie rekordy.
drop policy if exists "challenges read" on public.challenges;
create policy "challenges read"
  on public.challenges
  for select
  to authenticated
  using (true);

-- Progress: tylko właściciel widzi i modyfikuje swoje stemple.
drop policy if exists "progress select own" on public.challenge_progress;
create policy "progress select own"
  on public.challenge_progress
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "progress insert own" on public.challenge_progress;
create policy "progress insert own"
  on public.challenge_progress
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "progress delete own" on public.challenge_progress;
create policy "progress delete own"
  on public.challenge_progress
  for delete
  to authenticated
  using (user_id = auth.uid());

-- ── Seed przykładowy (odkomentuj i ustaw starts_at na realną datę startu) ──
-- insert into public.challenges (slug, days, starts_at, active)
-- values ('thirty-days-of-line', 30, current_date, true)
-- on conflict (slug) do nothing;

-- Po seedzie dodaj do en.ts i pl.ts:
--   'challenge.thirty-days-of-line.title': 'Thirty days of line',
--   'challenge.thirty-days-of-line.description': '…',
-- bez tego UI pokaże surowy klucz (translate() ma fallback „klucz jako tekst"
-- zgodnie z CLAUDE.md → sekcja i18n).
