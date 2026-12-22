-- 0048_security_hardening.sql
--
-- Pre-contest security audit (2026-12-21). NOT applied automatically:
-- review, then apply to production by hand.
--
-- 1) CRITICAL - contest account-age limits could be bypassed.
--    `authenticated` holds INSERT/UPDATE on every column of `public.profiles`
--    and the "update own" policy does not restrict columns, so any user could
--    run `update profiles set created_at = '2020-01-01' where id = auth.uid()`
--    from the browser console. `enforce_contest_entry` / `enforce_contest_vote`
--    read `profiles.created_at` for `entrant_min_account_days` /
--    `voter_min_account_days`, so fresh sock-puppet accounts could vote.
--    Fix: the triggers read `auth.users.created_at` (not client-writable) via
--    a locked-down helper, and client writes to `profiles.created_at` are
--    neutralised.
--
-- 2) MEDIUM - SECURITY DEFINER helpers were executable by `anon` through
--    PostgREST RPC (Supabase advisor 0028/0029). Every RLS policy that uses
--    them targets `authenticated` only, and trigger functions are never
--    called directly, so `anon` (and `authenticated`, for triggers) lose
--    EXECUTE. `is_group_owner` also gets an empty search_path.
--
-- 3) LOW - `chat_group_messages` let the sender UPDATE every column
--    (`group_id`, `sender_id`, `content`, `created_at`). The app only ever
--    soft-deletes (`deleted_at`), so the grant is narrowed to that column.
--
-- Idempotent.

-- ---------------------------------------------------------------------------
-- 1a) Account creation time from auth.users (service-side only)
-- ---------------------------------------------------------------------------
create or replace function public.account_created_at(uid uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select u.created_at from auth.users u where u.id = uid;
$$;

revoke all on function public.account_created_at(uuid) from public, anon, authenticated;
grant execute on function public.account_created_at(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 1b) Contest triggers: same logic as 0047, account age from auth.users
-- ---------------------------------------------------------------------------
create or replace function public.enforce_contest_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  c record;
  n integer;
  joined timestamptz;
begin
  select status, starts_at, submissions_end_at, max_entries, entrant_min_account_days
    into c
    from public.contests where id = new.contest_id for update;
  if not found then
    raise exception 'contest_not_found' using errcode = '23503';
  end if;
  if c.status <> 'published' or now() < c.starts_at or now() >= c.submissions_end_at then
    raise exception 'submissions_closed' using errcode = '42501';
  end if;
  joined := public.account_created_at(new.user_id);
  if exists (select 1 from public.profiles p
             where p.id = new.user_id and p.is_banned) then
    raise exception 'banned' using errcode = '42501';
  end if;
  if c.entrant_min_account_days > 0
     and (joined is null or joined > now() - make_interval(days => c.entrant_min_account_days)) then
    raise exception 'account_too_new' using errcode = '42501';
  end if;
  if c.max_entries is not null then
    select count(*) into n from public.contest_entries
     where contest_id = new.contest_id and disqualified_at is null;
    if n >= c.max_entries then
      raise exception 'contest_full' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_contest_entry() from public, anon, authenticated;

create or replace function public.enforce_contest_vote()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  e record;
  joined timestamptz;
begin
  select ce.user_id, ce.contest_id, ce.disqualified_at, c.status, c.starts_at,
         c.voting_end_at, c.voter_min_account_days, c.voting_audience, c.allow_vote_change
    into e
    from public.contest_entries ce
    join public.contests c on c.id = ce.contest_id
   where ce.id = new.entry_id
     for share of c;
  if not found then
    raise exception 'entry_not_found' using errcode = '23503';
  end if;
  if e.user_id = new.voter_id then
    raise exception 'own_entry' using errcode = '42501';
  end if;
  if e.status <> 'published' or now() < e.starts_at or now() >= e.voting_end_at then
    raise exception 'voting_closed' using errcode = '42501';
  end if;
  if e.disqualified_at is not null then
    raise exception 'entry_disqualified' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and not e.allow_vote_change and new.stars <> old.stars then
    raise exception 'vote_locked' using errcode = '42501';
  end if;
  joined := public.account_created_at(new.voter_id);
  if exists (select 1 from public.profiles p
             where p.id = new.voter_id and p.is_banned) then
    raise exception 'banned' using errcode = '42501';
  end if;
  if e.voter_min_account_days > 0
     and (joined is null or joined > now() - make_interval(days => e.voter_min_account_days)) then
    raise exception 'account_too_new' using errcode = '42501';
  end if;
  if e.voting_audience = 'entrants' and not exists (
       select 1 from public.contest_entries x
        where x.contest_id = e.contest_id and x.user_id = new.voter_id
          and x.disqualified_at is null) then
    raise exception 'entrants_only' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.enforce_contest_vote() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1c) profiles.created_at is server-owned
-- ---------------------------------------------------------------------------
-- Silently normalised instead of raising: the client upserts profiles with
-- partial payloads and must keep working. Server code (service_role) and
-- the SQL editor (postgres) are unaffected.
create or replace function public.protect_profile_created_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
revoke all on function public.protect_profile_created_at() from public, anon, authenticated;

drop trigger if exists trg_protect_profile_created_at on public.profiles;
create trigger trg_protect_profile_created_at
  before insert or update on public.profiles
  for each row execute function public.protect_profile_created_at();

-- ---------------------------------------------------------------------------
-- 2) SECURITY DEFINER helpers: no RPC access for anon / no direct calls
-- ---------------------------------------------------------------------------
-- Helpers used inside RLS policies for `authenticated`: keep that role.
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_current_user_admin() from public, anon;
revoke execute on function public.is_current_user_banned() from public, anon;
revoke execute on function public.is_group_invitee(uuid) from public, anon;
revoke execute on function public.is_group_member(uuid) from public, anon;
revoke execute on function public.is_group_owner(uuid) from public, anon;
-- Explicit, so the policies keep working even where the only grant was the
-- implicit PUBLIC one revoked above.
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.is_current_user_admin() to authenticated, service_role;
grant execute on function public.is_current_user_banned() to authenticated, service_role;
grant execute on function public.is_group_invitee(uuid) to authenticated, service_role;
grant execute on function public.is_group_member(uuid) to authenticated, service_role;
grant execute on function public.is_group_owner(uuid) to authenticated, service_role;

-- Trigger / event-trigger functions: EXECUTE is only checked when the
-- trigger is created, never when it fires, so nobody needs it.
revoke execute on function public.chat_groups_owner_only_fields() from public, anon, authenticated;
revoke execute on function public.enforce_not_banned() from public, anon, authenticated;
-- `rls_auto_enable` exists only in the hosted project, not on a fresh database.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- The body is fully schema-qualified, so an empty search_path is safe.
alter function public.is_group_owner(uuid) set search_path = '';

-- ---------------------------------------------------------------------------
-- 3) chat_group_messages: client may only soft-delete own messages
-- ---------------------------------------------------------------------------
revoke update on public.chat_group_messages from authenticated, anon;
grant update (deleted_at) on public.chat_group_messages to authenticated;

select pg_notify('pgrst', 'reload schema');
