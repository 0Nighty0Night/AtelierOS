-- 0047: rozbudowane zasady konkursów.
--
-- Warunki wygranej (próg ocen, metoda rankingu, liczba nagradzanych miejsc,
-- minimalna liczba zgłoszeń), zasady udziału (limit uczestników, wiek konta,
-- źródło pracy, wycofanie), zasady głosowania (kto głosuje, wiek konta,
-- zmiana głosu, anonimowe prace), ogłaszanie wyników (auto / ręcznie po
-- weryfikacji), nagrody za miejsca oraz moderacja zgłoszeń (dyskwalifikacja
-- z powodem i wyróżnienia zamiast samego usuwania).
--
-- Dostęp bez zmian: tylko service_role (patrz 0046), API decyduje, co jest
-- publiczne.

alter table public.contests
  add column if not exists ranking_method text not null default 'weighted'
    check (ranking_method in ('weighted', 'average', 'total')),
  add column if not exists min_votes_to_win integer not null default 3
    check (min_votes_to_win between 0 and 1000),
  add column if not exists winners_count smallint not null default 3
    check (winners_count between 1 and 10),
  add column if not exists min_entries integer not null default 0
    check (min_entries between 0 and 1000),
  add column if not exists max_entries integer
    check (max_entries is null or max_entries between 1 and 100000),
  add column if not exists entrant_min_account_days integer not null default 0
    check (entrant_min_account_days between 0 and 3650),
  add column if not exists voter_min_account_days integer not null default 0
    check (voter_min_account_days between 0 and 3650),
  add column if not exists entry_source text not null default 'any'
    check (entry_source in ('any', 'gallery', 'upload')),
  add column if not exists allow_withdraw boolean not null default true,
  add column if not exists voting_audience text not null default 'everyone'
    check (voting_audience in ('everyone', 'entrants')),
  add column if not exists allow_vote_change boolean not null default true,
  add column if not exists anonymous_entries boolean not null default false,
  add column if not exists results_mode text not null default 'auto'
    check (results_mode in ('auto', 'manual')),
  add column if not exists results_published_at timestamptz,
  add column if not exists prizes text[] not null default '{}'
    check (cardinality(prizes) <= 10
           and coalesce(char_length(array_to_string(prizes, '')), 0) <= 3000);

alter table public.contest_entries
  add column if not exists disqualified_at timestamptz,
  add column if not exists disqualified_reason text not null default ''
    check (char_length(disqualified_reason) <= 300),
  add column if not exists disqualified_by uuid references auth.users (id) on delete set null,
  add column if not exists award text not null default ''
    check (char_length(award) <= 60);

-- Zgłoszenie pracy -----------------------------------------------------------
-- FOR UPDATE zamiast FOR SHARE: przy limicie uczestników dwa równoległe
-- zgłoszenia nie mogą oba „zmieścić się” w ostatnim wolnym miejscu.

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
  select p.created_at into joined from public.profiles p where p.id = new.user_id;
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
revoke all on function public.enforce_contest_entry() from public;

-- Głos -----------------------------------------------------------------------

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
  select p.created_at into joined from public.profiles p where p.id = new.voter_id;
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
revoke all on function public.enforce_contest_vote() from public;

-- Wyniki: dokładamy sumę gwiazdek (metoda „suma”) i flagę dyskwalifikacji.
-- Kolumny dopisane NA KOŃCU — create or replace view nie pozwala zmienić
-- kolejności istniejących.

create or replace view public.contest_entry_scores
with (security_invoker = true) as
select
  ce.id         as entry_id,
  ce.contest_id,
  ce.user_id,
  ce.created_at,
  count(v.voter_id)::int                       as vote_count,
  round(avg(v.stars)::numeric, 2)              as avg_stars,
  round(((coalesce(sum(v.stars), 0) + 9)::numeric
         / (count(v.voter_id) + 3)), 4)        as score,
  coalesce(sum(v.stars), 0)::int               as sum_stars,
  (ce.disqualified_at is not null)             as disqualified
from public.contest_entries ce
left join public.contest_votes v on v.entry_id = ce.id
group by ce.id;

revoke all on public.contest_entry_scores from anon, authenticated;

select pg_notify('pgrst', 'reload schema');
