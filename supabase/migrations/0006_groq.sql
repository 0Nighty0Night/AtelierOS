-- ATELIER OS - Groq jako alternatywny provider AI
-- Wklej CAŁOŚĆ w Supabase -> SQL Editor -> Run.
-- Idempotentne: jeśli kolumny już są, pomija.
--
-- 1) ai_provider - wybór aktywnego providera ('gemini' lub 'groq')
-- 2) groq_api_key_encrypted - klucz Groq, szyfrowany AES-256-GCM tak samo jak Gemini
-- 3) groq_model - nazwa modelu Groq (default: Llama 4 Scout - multimodalny)

alter table public.profiles
  add column if not exists ai_provider text not null default 'gemini';

alter table public.profiles
  add column if not exists groq_api_key_encrypted text;

alter table public.profiles
  add column if not exists groq_model text not null default 'meta-llama/llama-4-scout-17b-16e-instruct';

-- Przeładowanie cache PostgREST
select pg_notify('pgrst', 'reload schema');
