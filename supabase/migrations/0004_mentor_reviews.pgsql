-- ATELIER OS - Mentor reviews (per-image header + 1-10 scores)
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Dodaje kolumny do gallery_items i posts. Nie usuwa niczego
-- (skills_before/after zostają – potrzebne dla badge +/- na /stats).

-- gallery_items: opinia mentora dla konkretnego zdjęcia
alter table public.gallery_items add column if not exists mentor_header text;
alter table public.gallery_items add column if not exists mentor_scores jsonb;

-- posts: kopia opinii mentora (żeby post miał pełen snapshot, nawet gdy galeria zostanie wyczyszczona)
alter table public.posts add column if not exists mentor_header text;
alter table public.posts add column if not exists mentor_scores jsonb;

-- Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
