-- ============================================================
-- ATELIER OS — 0016 admin / moderation
-- ============================================================
-- Zastępuje dwie wcześniejsze migracje:
--   • 0012_profiles_is_admin.sql (usunięty — wchłonięty tutaj)
--   • 0014_admin.sql               (przenumerowany tutaj)
--
-- Uruchom CAŁY plik w Supabase → SQL Editor → Run. Idempotentne.
--
-- Zakres:
--   • kolumny administracyjne na profilach (is_admin, is_banned, ...),
--   • indeksy częściowe pod listing adminów i banów,
--   • tabelę public.bans + politykę SELECT (własne lub admin),
--   • helpery RLS: is_current_user_admin() i is_admin() (alias),
--   • trigger enforce_not_banned() blokujący banowanym INSERT
--     na posts i post_comments.
--
-- Wymaga wcześniej uruchomionych migracji:
--   0001_init.sql          (public.profiles)
--   0003_community.sql     (public.posts)
--   0009_social.sql        (public.post_comments)
--
-- Uwaga: NIE dodaje polityk INSERT/UPDATE na public.bans — wpisy robi
-- service_role (service client). Jeśli moderacja ma działać przez
-- klienta authenticated, dopisz politykę "bans insert by admin" osobno.
-- ============================================================

-- 1) Kolumny administracyjne na profilach
alter table public.profiles
  add column if not exists is_admin      boolean      not null default false,
  add column if not exists is_banned     boolean      not null default false,
  add column if not exists banned_at     timestamptz,
  add column if not exists banned_reason text,
  add column if not exists banned_by     uuid references auth.users(id) on delete set null;

comment on column public.profiles.is_admin is
  'Globalne uprawnienie administratora. Ustawiane wyłącznie ręcznie (SQL) — patrz supabase/admin-grant.sql i supabase/admin-revoke.sql.';

create index if not exists profiles_is_admin_idx
  on public.profiles (is_admin) where is_admin = true;
create index if not exists profiles_is_banned_idx
  on public.profiles (is_banned) where is_banned = true;

-- 2) Historia banów
create table if not exists public.bans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  admin_id   uuid references auth.users(id) on delete set null,
  reason     text,
  created_at timestamptz not null default now(),
  lifted_at  timestamptz
);
create index if not exists bans_user_idx
  on public.bans (user_id, created_at desc);

alter table public.bans enable row level security;
revoke all on public.bans from anon;
revoke all on public.bans from authenticated;
grant select on public.bans to authenticated;

-- 3) Helpery: czy aktualny user jest adminem?
--
-- `is_current_user_admin()` — właściwa nazwa używana w politykach RLS.
-- `is_admin()` — alias zachowany dla kompatybilności z wcześniejszą
--   migracją 0012_profiles_is_admin.sql (jeśli gdzieś w kodzie lub SQL
--   wołane jest public.is_admin(), tutaj nadal działa).
--
-- `SECURITY DEFINER` + `set search_path = ''` (pusty) — bezpieczna wersja:
-- wszystkie obiekty w ciele są kwalifikowane (public.profiles, auth.uid()),
-- więc nie ma ryzyka podmiany przez search_path injection.
create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- REVOKE z PUBLIC: domyślnie EXECUTE trafia do roli-widma PUBLIC.
revoke all on function public.is_current_user_admin() from public;
revoke all on function public.is_admin() from public;

-- anon: funkcje zwracają false (auth.uid() = NULL), ale EXECUTE jest
-- potrzebne, żeby zapytanie anonimowe kończyło się pustym wynikiem,
-- a nie "permission denied for function".
grant execute on function public.is_current_user_admin() to anon;
grant execute on function public.is_current_user_admin() to authenticated;
grant execute on function public.is_current_user_admin() to service_role;
grant execute on function public.is_admin() to anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_admin() to service_role;

-- 4) Polityka SELECT na bans: swoje widzi każdy, wszystkie widzi admin
drop policy if exists bans_select_self_or_admin on public.bans;
create policy bans_select_self_or_admin
  on public.bans for select to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

-- 5) Trigger: banowani nie mogą nic pisać
create or replace function public.enforce_not_banned()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_banned
  ) then
    raise exception 'Konto jest zbanowane.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Guard na wypadek, gdyby posts/post_comments jeszcze nie istniały
-- (migracja 0016 powinna iść po 0003 i 0009, ale zostawiamy to odporne).
do $$
begin
  if to_regclass('public.posts') is not null then
    execute 'drop trigger if exists trg_block_banned on public.posts';
    execute 'create trigger trg_block_banned before insert on public.posts for each row execute function public.enforce_not_banned()';
  end if;
  if to_regclass('public.post_comments') is not null then
    execute 'drop trigger if exists trg_block_banned on public.post_comments';
    execute 'create trigger trg_block_banned before insert on public.post_comments for each row execute function public.enforce_not_banned()';
  end if;
end $$;

select pg_notify('pgrst', 'reload schema');
