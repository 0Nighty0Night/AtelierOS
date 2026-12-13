-- 0037: post na Społeczności może być pracą do oceny (Community).
-- Klient nie ma UPDATE na posts (poza caption), więc link ustawia tylko API.
alter table public.posts
  add column if not exists community_work_id uuid
  references public.community_works(id) on delete set null;
create index if not exists posts_community_work_id_idx on public.posts(community_work_id);
