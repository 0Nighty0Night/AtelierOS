-- 0032_api_only_social_writes.sql
--
-- Komentarze, polubienia postów i „myśli" zapisują wyłącznie route handlery
-- (/api/posts/[id]/comments, /api/posts/[id]/like, /api/thoughts) przez
-- service_role, z ban-checkiem i rate-limitem. Bezpośredni INSERT z klienta
-- omijał limity (np. 1000 komentarzy skryptem), więc go odbieramy.
-- Odczyt i usuwanie własnych wierszy zostają bez zmian.

revoke insert, update on public.post_comments from anon, authenticated;
revoke insert, update on public.post_likes from anon, authenticated;
revoke insert, update on public.thoughts from anon, authenticated;

select pg_notify('pgrst', 'reload schema');
