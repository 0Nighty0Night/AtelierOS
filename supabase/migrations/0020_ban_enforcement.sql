-- ATELIER OS — 0020 ban enforcement (rozszerzony)
-- Cel: dopiąć egzekwowanie bana we wszystkich ścieżkach, w których user
-- może pisać (posty, komentarze, DM, myśli, galeria, wiadomości grupowe).
--
-- Tło: migracja 0016 podłączyła trigger tylko do public.posts
-- i public.post_comments. To zostawia luki: wiadomości prywatne, myśli,
-- galeria, czat grupowy. Dodatkowo endpointy, które piszą przez
-- service_role (np. /api/messages, /api/posts/[id]/comments,
-- /api/thoughts), nie mają auth.uid() w kontekście triggera, więc trigger
-- ich nie złapie — dla nich potrzebna jest warstwa aplikacyjna
-- (patrz instrukcja ręczna na końcu tej wiadomości).
--
-- Wymaga: 0016_admin.sql (kolumna is_banned).
-- Idempotentna — można uruchomić wielokrotnie.

-- =========================================================================
-- 1) Sanity check: is_banned musi istnieć
-- =========================================================================
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'is_banned'
  ) then
    raise exception
      'Brak kolumny public.profiles.is_banned. Uruchom najpierw 0016_admin.sql.';
  end if;
end $$;

-- =========================================================================
-- 2) Helper: czy AKTUALNY user jest zbanowany? (do RLS)
-- =========================================================================
create or replace function public.is_current_user_banned()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_banned from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

revoke all on function public.is_current_user_banned() from public;
grant execute on function public.is_current_user_banned() to authenticated;
grant execute on function public.is_current_user_banned() to service_role;

-- =========================================================================
-- 3) Trigger function — nadpisujemy wersję z 0016
--    `search_path = ''` (pusty) zamiast 'public' — defensywnie; wszystkie
--    obiekty w ciele są kwalifikowane (public.profiles, auth.uid()).
-- =========================================================================
create or replace function public.enforce_not_banned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_banned = true
  ) then
    raise exception 'Konto jest zbanowane.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- =========================================================================
-- 4) Podłącz trigger do wszystkich tabel, w które user pisze
--    (drop+create załatwia też przypadki, gdzie stary trigger był
--    niepodłączony / podłączony do złej tabeli / na złym evencie).
-- =========================================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'posts',
    'post_comments',
    'messages',
    'thoughts',
    'gallery_items',
    'chat_group_messages'
  ];
begin
  foreach tbl in array tables loop
    if to_regclass('public.' || tbl) is not null then
      execute format(
        'drop trigger if exists trg_block_banned on public.%I',
        tbl
      );
      execute format(
        'create trigger trg_block_banned before insert on public.%I '
        || 'for each row execute function public.enforce_not_banned()',
        tbl
      );
    end if;
  end loop;
end $$;

-- =========================================================================
-- 5) RLS: dodatkowa warstwa na posts i post_comments (INSERT).
--    Belt + suspenders — nawet gdyby ktoś usunął trigger, RLS zablokuje
--    INSERT z klienta użytkownika (user client). Endpointów service_role
--    to nie dotyczy (RLS jest pomijany), patrz instrukcja ręczna.
-- =========================================================================
drop policy if exists "posts insert own" on public.posts;
create policy "posts insert own" on public.posts
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and not public.is_current_user_banned()
  );

drop policy if exists "comments insert own" on public.post_comments;
create policy "comments insert own" on public.post_comments
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and not public.is_current_user_banned()
  );

-- =========================================================================
-- RELOAD SCHEMATU POSTGREST
-- =========================================================================
select pg_notify('pgrst', 'reload schema');
