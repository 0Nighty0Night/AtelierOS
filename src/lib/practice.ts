revoke all on public.gallery_items from anon;
revoke all on public.gallery_items from authenticated;
grant select, insert, update, delete on table public.gallery_items to authenticated;
grant select on table public.gallery_items to anon;
...
drop policy if exists "gallery anon deny" on public.gallery_items;
create policy "gallery anon deny" on public.gallery_items
  for select to anon using (false);
