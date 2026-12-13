-- 0034_workspace_mode.sql
--
-- PR-W1 (plan: docs/atelier-os-community-plan.md, Sektory 11 i 21).
-- Wariant konta: 'mentor' (mentor AI) albo 'community' (wyłącznie ludzka
-- krytyka). Jedna flaga na profilu — wspólna tożsamość, jedno konto.
--
-- * NULL = „jeszcze nie wybrał” → AuthGate pokazuje /onboarding/atelier.
--   Istniejące konta dostają 'mentor' (backfill), żeby nic im się nie zmieniło.
-- * Klient (authenticated/anon) NIE może ustawić ani zmienić wariantu —
--   robi to wyłącznie POST /api/onboarding/workspace (service_role), raz.
-- * Dwie kolumny ustawień Community (§13): domyślna dostępność pracy
--   do krytyki i preferowane medium — zwykłe preferencje, klient je edytuje.
--
-- Idempotentna.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'workspace_mode'
                 and typnamespace = 'public'::regnamespace) then
    create type public.workspace_mode as enum ('mentor', 'community');
  end if;
end $$;

alter table public.profiles
  add column if not exists workspace_mode public.workspace_mode,
  add column if not exists critique_default_open boolean not null default true,
  add column if not exists preferred_medium text
    check (preferred_medium is null or char_length(preferred_medium) <= 40);

-- Backfill tylko przy pierwszym uruchomieniu (wtedy NULL mają wszyscy).
-- Kolejne uruchomienia nie mogą nadpisać nowych kont, które jeszcze wybierają.
do $$
begin
  if not exists (select 1 from public.profiles where workspace_mode is not null) then
    update public.profiles set workspace_mode = 'mentor' where workspace_mode is null;
  end if;
end $$;

create or replace function public.protect_workspace_mode()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Ten sam test roli co 0026: service_role i postgres przechodzą.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.workspace_mode := null;
  elsif new.workspace_mode is distinct from old.workspace_mode then
    raise exception 'Wariant konta (atelier) zmienia się tylko przez onboarding.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_workspace_mode() from public;

drop trigger if exists trg_protect_workspace_mode on public.profiles;
create trigger trg_protect_workspace_mode
  before insert or update on public.profiles
  for each row execute function public.protect_workspace_mode();

-- 0026: SELECT na profiles jest per kolumna.
grant select (workspace_mode, critique_default_open, preferred_medium)
  on public.profiles to authenticated;

select pg_notify('pgrst', 'reload schema');
