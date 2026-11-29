'use client';

import { createBrowserClient } from '@supabase/ssr';

function getEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Brak NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. ' +
        'Sprawdź plik .env.local w korzeniu projektu i zrestartuj `bun run dev` ' +
        '(zmienne NEXT_PUBLIC_* są inline-owane przy starcie).'
    );
  }

  return { url, key };
}

export function createClient() {
  const { url, key } = getEnv();
  return createBrowserClient(url, key);
}
