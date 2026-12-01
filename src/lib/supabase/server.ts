import 'server-only';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import {
  createClient as createAdminClient,
  SupabaseClient,
} from '@supabase/supabase-js';
import { cookies } from 'next/headers';

type CookieToSet = { name: string; value: string; options: CookieOptions };

function getEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Brak NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. ' +
        'Sprawdź .env.local i zrestartuj serwer.'
    );
  }

  return { url, key };
}

export async function createServerSupabaseClient() {
  const { url, key } = getEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet: CookieToSet[]) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from RSC — ignore.
        }
      },
    },
  });
}

let serviceSingleton: SupabaseClient | null = null;

export function createServiceClient(): SupabaseClient {
  if (serviceSingleton) return serviceSingleton;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error(
      'Brak NEXT_PUBLIC_SUPABASE_URL. Sprawdź .env.local i zrestartuj serwer.'
    );
  }
  if (!key || key === '...') {
    throw new Error(
      'Brak SUPABASE_SERVICE_ROLE_KEY (albo placeholder "..."). ' +
        'Wklej klucz z Supabase → Project Settings → API → Secret keys.'
    );
  }

  serviceSingleton = createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return serviceSingleton;
}
