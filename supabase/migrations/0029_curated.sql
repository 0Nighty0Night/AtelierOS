-- 0029_curated.sql
--
-- „Wybrane" (PR-O1 / backlog #15 w wersji minimalnej). Admin podbija post
-- z menu ⋯ w feedzie, a Społeczność pokazuje pasek wyróżnionych prac nad
-- feedem. W pierwotnym planie jako 0023_curated.sql — przenumerowane, żeby
-- kolejność plików odpowiadała kolejności wdrożeń.
--
-- Zapis wyłącznie przez POST /api/admin/curate (service_role). Klient nie ma
-- UPDATE na tych kolumnach (0028 zostawia mu tylko `caption`).

alter table public.posts
  add column if not exists curated_at timestamptz,
  add column if not exists curated_by uuid references auth.users (id) on delete set null;

create index if not exists posts_curated_idx
  on public.posts (curated_at desc) where curated_at is not null;

select pg_notify('pgrst', 'reload schema');
