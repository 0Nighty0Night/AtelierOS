-- ATELIER OS - Reviews columns + nowe domyślne modele Gemini
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Ta migracja jest idempotentna (można uruchomić wielokrotnie).
-- 1) Upewnia się, że kolumny mentor_header / mentor_scores istnieją
--    (na wypadek gdyby migracja 0004 nie została wykonana).
-- 2) Zmienia domyślny model Gemini z 'gemini-2.5-flash' na 'gemini-3.8-flash'
--    (2.5-flash nie działa już dla nowych kont Google).
-- 3) Migruje istniejących użytkowników z 'gemini-2.5-flash' na 'gemini-3.8-flash'.
-- 4) Przeładowuje cache PostgREST.

-- 1) Kolumny opinii mentora (bezpieczne, jeśli już są)
alter table public.gallery_items add column if not exists mentor_header text;
alter table public.gallery_items add column if not exists mentor_scores jsonb;
alter table public.posts add column if not exists mentor_header text;
alter table public.posts add column if not exists mentor_scores jsonb;

-- 2) Nowy domyślny model Gemini
alter table public.profiles alter column gemini_model set default 'gemini-3.8-flash';

-- 3) Migracja istniejących użytkowników z wycofanego modelu
update public.profiles
set gemini_model = 'gemini-3.8-flash'
where gemini_model = 'gemini-2.5-flash';

-- 4) Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
