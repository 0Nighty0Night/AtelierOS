-- ATELIER OS - właściciel może edytować i usuwać własne posty
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Idempotentne: można odpalić wielokrotnie, także gdy polityki już istnieją.
--
-- Potrzebne, żeby przyciski "edytuj opis" i "usuń post" na /profile
-- realnie działały (bez polityk UPDATE/DELETE PostgREST zwraca 0 wierszy
-- i nie zgłasza błędu).

alter table public.posts enable row level security;

-- Table-level grants (ROLA = authenticated; RLS pilnuje "który wiersz")
grant select, insert, update, delete on table public.posts to authenticated;

-- Właściciel może zmieniać własne posty
drop policy if exists "posts owner update" on public.posts;
create policy "posts owner update" on public.posts
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Właściciel może usuwać własne posty
drop policy if exists "posts owner delete" on public.posts;
create policy "posts owner delete" on public.posts
  for delete to authenticated
  using (auth.uid() = user_id);

-- Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
