-- 0045_workspace_mode_switch.sql
--
-- Zmiana wariantu konta (Mentor <-> Community) w Ustawieniach, najwyżej raz
-- na 7 dni. Zmiana nie rusza postępu (umiejętności, prace, rangi, streak) —
-- przełącza wyłącznie `workspace_mode`.
--
-- * `workspace_mode_changed_at` — kiedy użytkownik ostatnio ZMIENIŁ wariant
--   po pierwszym wyborze. NULL = nigdy nie zmieniał (pierwszy wybór
--   w onboardingu go nie ustawia).
-- * Wariant i znacznik czasu ustawia wyłącznie service_role:
--   POST /api/onboarding/workspace (pierwszy wybór) i
--   POST /api/settings/workspace (zmiana, okno 7 dni pilnowane w jednym
--   UPDATE z warunkiem na starym trybie i czasie).
-- * Rola `authenticated` ma UPDATE/INSERT na całej tabeli `profiles`
--   (0001/0002), więc sam brak grantu nie wystarczy. Trigger z 0034
--   rozszerzamy o nową kolumnę: klient nie ustawi jej ani przy INSERT,
--   ani przy UPDATE (inaczej mógłby wpisać datę sprzed tygodnia i obejść limit).
-- * SELECT na `profiles` jest per kolumna (0026), więc nadajemy go jawnie —
--   UI ustawień czyta znacznik, żeby pokazać datę następnej zmiany.
--
-- Idempotentna. Nie zmienia danych.

alter table public.profiles
  add column if not exists workspace_mode_changed_at timestamptz;

comment on column public.profiles.workspace_mode_changed_at is
  'Ostatnia zmiana wariantu po pierwszym wyborze (NULL = nigdy). Ustawia tylko service_role.';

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
    new.workspace_mode_changed_at := null;
  elsif new.workspace_mode is distinct from old.workspace_mode
     or new.workspace_mode_changed_at is distinct from old.workspace_mode_changed_at then
    raise exception 'Wariant konta (atelier) zmienia się tylko przez API.'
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

grant select (workspace_mode_changed_at) on public.profiles to authenticated;

select pg_notify('pgrst', 'reload schema');
