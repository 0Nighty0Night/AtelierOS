-- ============================================================
-- ATELIER OS — 0014 admin / moderation
-- ============================================================
-- Uruchom CAŁY plik w Supabase → SQL Editor → Run. Idempotentne.
-- Dodaje kolumny admina, tabelę banów, helper RLS i trigger blokujący
-- banowanym pisanie (posts + post_comments).
-- ============================================================

-- 1) Kolumny administracyjne na profilach
alter table public.profiles
  add column if not exists is_admin      boolean      not null default false,
  add column if not exists is_banned     boolean      not null default false,
  add column if not exists banned_at     timestamptz,
  add column if not exists banned_reason text,
  add column if not exists banned_by     uuid references auth.users(id) on delete set null;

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

-- 3) Helper: czy aktualny user jest adminem?
create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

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
