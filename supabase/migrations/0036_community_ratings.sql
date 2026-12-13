-- 0036_community_ratings.sql
--
-- PR-W6 + PR-W8 (plan: Sektory 14.3–14.4 i 21.3). Ludzka ocena pracy
-- w 6 wymiarach `SkillKey`, skala 1–10, plus opcjonalna krytyka
-- („mocne strony” / „do przemyślenia”, Sektor 15 #2).
--
-- Limit 25 oceniających egzekwuje trigger, nie UI: blokuje wiersz pracy
-- (`FOR UPDATE`), więc dwie równoległe oceny nie przepchną 26. Po 25. ocenie
-- praca przechodzi w 'closed', ale zostaje widoczna ze średnimi.
--
-- Średnie liczy baza (widoki `security_invoker`), żeby każdy ekran
-- pokazywał te same liczby. Reguła autora: do 10 ocenionych prac średnia
-- prosta, powyżej — ważona liczbą ocen pracy.
--
-- Zapis wyłącznie przez API (service_role). Idempotentna.

create table if not exists public.community_ratings (
  work_id uuid not null references public.community_works (id) on delete cascade,
  rater_id uuid not null references auth.users (id) on delete cascade,
  anatomy smallint not null check (anatomy between 1 and 10),
  pose smallint not null check (pose between 1 and 10),
  line smallint not null check (line between 1 and 10),
  color smallint not null check (color between 1 and 10),
  light smallint not null check (light between 1 and 10),
  detail smallint not null check (detail between 1 and 10),
  strengths text check (strengths is null or char_length(strengths) <= 500),
  to_consider text check (to_consider is null or char_length(to_consider) <= 500),
  created_at timestamptz not null default now(),
  primary key (work_id, rater_id)
);

create index if not exists community_ratings_rater_idx
  on public.community_ratings (rater_id);

create or replace function public.enforce_rating_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  w record;
  n integer;
begin
  select user_id, status into w
  from public.community_works where id = new.work_id
  for update;

  if not found then
    raise exception 'work_not_found' using errcode = 'P0002';
  end if;
  if w.user_id = new.rater_id then
    raise exception 'own_work' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles p
             where p.id = new.rater_id and p.is_banned) then
    raise exception 'Konto jest zbanowane.' using errcode = '42501';
  end if;

  select count(*) into n from public.community_ratings where work_id = new.work_id;
  if w.status <> 'open' or n >= 25 then
    raise exception 'work_closed' using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function public.close_after_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.community_ratings where work_id = new.work_id) >= 25 then
    update public.community_works set status = 'closed' where id = new.work_id;
  end if;
  return null;
end;
$$;

-- Autor nie otworzy ponownie pracy, która zebrała komplet 25 ocen.
create or replace function public.keep_full_work_closed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'open' and old.status = 'closed'
     and (select count(*) from public.community_ratings where work_id = new.id) >= 25 then
    raise exception 'work_full' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_rating_cap() from public;
revoke all on function public.close_after_cap() from public;
revoke all on function public.keep_full_work_closed() from public;

drop trigger if exists trg_enforce_rating_cap on public.community_ratings;
create trigger trg_enforce_rating_cap
  before insert on public.community_ratings
  for each row execute function public.enforce_rating_cap();

drop trigger if exists trg_close_after_cap on public.community_ratings;
create trigger trg_close_after_cap
  after insert on public.community_ratings
  for each row execute function public.close_after_cap();

drop trigger if exists trg_keep_full_work_closed on public.community_works;
create trigger trg_keep_full_work_closed
  before update of status on public.community_works
  for each row execute function public.keep_full_work_closed();

alter table public.community_ratings enable row level security;

drop policy if exists "community_ratings read all" on public.community_ratings;
create policy "community_ratings read all" on public.community_ratings
  for select to authenticated using (true);

revoke all on public.community_ratings from anon;
revoke insert, update, delete on public.community_ratings from authenticated;

-- ---------------------------------------------------------------------------
-- Agregaty
-- ---------------------------------------------------------------------------
create or replace view public.community_work_scores
with (security_invoker = on) as
select
  w.id as work_id,
  w.user_id,
  w.medium,
  w.status,
  w.created_at,
  count(r.rater_id)::int as rater_count,
  round(avg(r.anatomy), 2) as avg_anatomy,
  round(avg(r.pose), 2) as avg_pose,
  round(avg(r.line), 2) as avg_line,
  round(avg(r.color), 2) as avg_color,
  round(avg(r.light), 2) as avg_light,
  round(avg(r.detail), 2) as avg_detail,
  round(avg((r.anatomy + r.pose + r.line + r.color + r.light + r.detail) / 6.0), 2) as total_avg
from public.community_works w
left join public.community_ratings r on r.work_id = w.id
group by w.id;

create or replace view public.community_author_scores
with (security_invoker = on) as
with rated as (
  select s.*,
         case when count(*) over (partition by s.user_id) > 10
              then s.rater_count else 1 end as wt
  from public.community_work_scores s
  where s.rater_count > 0
)
select
  user_id,
  count(*)::int as works_rated,
  sum(rater_count)::int as ratings_received,
  round(sum(avg_anatomy * wt) / sum(wt), 2) as avg_anatomy,
  round(sum(avg_pose * wt) / sum(wt), 2) as avg_pose,
  round(sum(avg_line * wt) / sum(wt), 2) as avg_line,
  round(sum(avg_color * wt) / sum(wt), 2) as avg_color,
  round(sum(avg_light * wt) / sum(wt), 2) as avg_light,
  round(sum(avg_detail * wt) / sum(wt), 2) as avg_detail,
  round(sum(total_avg * wt) / sum(wt), 2) as total_avg
from rated
group by user_id;

create or replace view public.community_medium_scores
with (security_invoker = on) as
select
  lower(trim(medium)) as medium,
  count(*)::int as works_rated,
  round(avg(total_avg), 2) as total_avg
from public.community_work_scores
where rater_count > 0 and medium is not null and trim(medium) <> ''
group by lower(trim(medium));

revoke all on public.community_work_scores, public.community_author_scores,
  public.community_medium_scores from anon;
grant select on public.community_work_scores, public.community_author_scores,
  public.community_medium_scores to authenticated;

select pg_notify('pgrst', 'reload schema');
