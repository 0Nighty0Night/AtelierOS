import 'server-only';
import { createClient } from '@supabase/supabase-js';

/**
 * Klient z kluczem `service_role` — omija RLS.
 *
 * Wyłącznie po stronie serwera (route handlers, server actions). Nigdy nie
 * importuj tego pliku z komponentu klienckiego — `SUPABASE_SERVICE_ROLE_KEY`
 * nie ma prefiksu `NEXT_PUBLIC_`, więc Next i tak nie wstrzyknie go do
 * bundle'a, ale import w kliencie wywali się dopiero w runtime. `server-only`
 * zamienia ten błąd w błąd kompilacji.
 */
export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Placeholder "..." z .env.example też odrzucamy — inaczej błąd wyleci
  // dopiero jako 401 z API, bez wskazówki gdzie szukać.
  if (!url || !key || key === '...') {
    throw new Error(
      'Brak NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY. ' +
        'Uzupełnij plik .env.local w korzeniu projektu i zrestartuj serwer ' +
        '(klucz service_role jest tylko server-side — nigdy do klienta).'
    );
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
