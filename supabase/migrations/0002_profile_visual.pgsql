-- ATELIER OS - profile visuals (avatar, banner, bio) + konwersja na table-level grants
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Ta migracja:
--   1) dodaje brakujące kolumny profilu,
--   2) cofa poprzednie column-level grants (revoke all kasuje również je),
--   3) ustawia table-level grants dla authenticated + select dla anon,
--   4) odświeża RLS policies dla anon (deny) i authenticated,
--   5) przeładowuje cache PostgREST.
-- Oczekiwany wynik ostatniej linii: "Success" (a jeśli wynik funkcji — to OK).

-- 1) Nowe kolumny
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;

alter table public.profiles enable row level security;

-- 2) Czyszczenie grantów (tabelowych i kolumnowych)
revoke all on public.profiles from anon;
revoke all on public.profiles from authenticated;

-- 3) Table-level grants (RLS jest warstwą bezpieczeństwa)
grant select, insert, update on table public.profiles to authenticated;
grant select on table public.profiles to anon;

-- 4) RLS policies
drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles anon deny" on public.profiles;
create policy "profiles anon deny" on public.profiles
  for select to anon using (false);

-- 5) Reload cache PostgREST
select pg_notify('pgrst', 'reload schema');
