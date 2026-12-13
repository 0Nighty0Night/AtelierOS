-- ATELIER OS — 0022 follows (backlog #11)
-- Graf obserwacji artystów: jednokierunkowe „obserwuję”.
-- Odrębny byt od znajomych (dwukierunkowe, po akceptacji, zob. social-client).
-- Bezpieczne do wielokrotnego uruchomienia.
--
-- Wymaga wcześniej uruchomionych migracji:
--   0001_init.sql   (public.profiles, auth.users),
--   0016_admin.sql  (public.enforce_not_banned() — opcjonalne, patrz niżej).
--
-- Jeśli 0016 nie zostało jeszcze zaaplikowane, sekcja 4 (trigger) zostanie
-- pominięta — uruchom tę migrację ponownie po 0016, żeby trigger doszedł.

-- 1) Tabela
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followee_id uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_no_self check (follower_id <> followee_id)
);

-- Licznik „obserwujących” filtruje po followee_id,
-- licznik „obserwowanych” po follower_id — oba potrzebują indeksu.
create index if not exists follows_followee_idx on public.follows (followee_id);
create index if not exists follows_follower_idx on public.follows (follower_id);

-- 2) RLS
alter table public.follows enable row level security;

-- Reset starych polityk (idempotencja).
drop policy if exists "follows select all" on public.follows;
drop policy if exists "follows insert own" on public.follows;
drop policy if exists "follows delete own" on public.follows;

-- Odczyt dla wszystkich zalogowanych — potrzebny do liczników
-- i listy obserwujących na profilu publicznym. Spójne z decyzją
-- z 0017_profiles_public_read.sql (profile i tak są publiczne dla
-- authenticated), więc krawędzie obserwacji nie ujawniają nic więcej
-- niż sama lista profili.
create policy "follows select all" on public.follows
  for select to authenticated using (true);

-- Zapis tylko własnych obserwacji (PK pilnuje unikalności).
create policy "follows insert own" on public.follows
  for insert to authenticated with check (follower_id = auth.uid());

create policy "follows delete own" on public.follows
  for delete to authenticated using (follower_id = auth.uid());

-- 3) Granty (spójne z konwencją 0001_init.sql);
-- anon nie potrzebuje dostępu — strony profilu są za AuthGate.
revoke all on public.follows from anon;
grant select, insert, delete on public.follows to authenticated;

-- 4) Trigger: banowani nie mogą obserwować.
--
-- Reużywamy `public.enforce_not_banned()` z 0016_admin.sql zamiast
-- duplikować warunek — jeden punkt prawdy dla całej moderacji.
-- Guard `to_regprocedure` czyni migrację odporną na kolejność: jeśli 0016
-- jeszcze nie było, sekcja po prostu się pominie.
do $$
begin
  if to_regprocedure('public.enforce_not_banned()') is not null then
    execute 'drop trigger if exists trg_block_banned on public.follows';
    execute 'create trigger trg_block_banned before insert on public.follows for each row execute function public.enforce_not_banned()';
  end if;
end $$;

select pg_notify('pgrst', 'reload schema');
