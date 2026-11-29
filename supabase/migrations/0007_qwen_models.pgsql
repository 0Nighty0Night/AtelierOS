-- ATELIER OS - Qwen jako domyślne modele Groq
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Idempotentne.
--
-- Zmienia domyślny model Groq z meta-llama/llama-4-* na qwen/qwen3.8-27b
-- i migruje użytkowników, którzy mieli ustawione któryś z modeli Llama 4.

alter table public.profiles
  alter column groq_model set default 'qwen/qwen3.8-27b';

update public.profiles
set groq_model = 'qwen/qwen3.8-27b'
where groq_model in (
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct'
);

-- Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
