-- 0028_posts_gallery_writes_via_api.sql
--
-- PR-S3 / PR-S4 domknięte w bazie. Nowe posty i zdjęcia galerii zapisują
-- wyłącznie POST /api/posts i POST /api/gallery (service_role, z ban-checkiem,
-- rate-limitem i walidacją rozmiaru). Bez tej migracji klient nadal mógł
-- ominąć API bezpośrednim INSERT-em z konsoli przeglądarki.
--
-- Klient dalej może:
--   • posts: edytować własny podpis (`caption`) i usuwać własne posty,
--   • gallery_items: dopisać recenzję mentora / zmienić nazwę i usuwać.
-- Pozostałe kolumny (image_data, mentor_scores w postach, user_id, …) są
-- dla klienta tylko do odczytu — nie da się podmienić obrazu na 50 MB ani
-- dopisać sobie ocen mentora po publikacji.

revoke insert on public.posts from anon, authenticated;
revoke update on public.posts from anon, authenticated;
grant update (caption) on public.posts to authenticated;

revoke insert on public.gallery_items from anon, authenticated;
revoke update on public.gallery_items from anon, authenticated;
grant update (name, mentor_header, mentor_scores) on public.gallery_items to authenticated;

-- Twardy limit podpisu (zgodny z POST_CAPTION_MAX_CHARS i polem w UI).
alter table public.posts
  drop constraint if exists posts_caption_length;
alter table public.posts
  add constraint posts_caption_length
  check (caption is null or char_length(caption) <= 500);

select pg_notify('pgrst', 'reload schema');
