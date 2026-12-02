import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { logServerError } from '@/lib/api-errors';
import { escapeLikePattern } from '@/lib/like-escape';
import { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

interface SearchResult {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  handle: string | null;
}

const MAX_QUERY_LENGTH = 100;
const SEARCH_LIMIT = 20;

/**
 * Wykrywa błąd PostgREST/Postgresa oznaczający brak KOLUMNY w schemacie.
 * PostgREST pakuje to na kilka sposobów ("Could not find the 'handle' column
 * of 'profiles' in the schema cache", "column profiles.handle does not
 * exist", …), więc sprawdzamy wszystkie znane warianty — a nazwę kolumny
 * wymuszamy, żeby nie łapać przypadkowych błędów.
 *
 * Potrzebne, bo `handle` dochodzi dopiero w migracji 0013 — na starej bazie
 * endpoint musi dalej działać (szukać po samej nazwie), a nie zwracać 500
 * tylko dlatego, że nie zna jednej kolumny.
 */
function isMissingColumnError(message: string, column: string): boolean {
  if (!message.includes(column)) return false;
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

/**
 * Zwraca wszystkie profile pasujące do `pattern` po nazwie LUB handle,
 * deduplikacja po `id`.
 *
 * Świadomie dwa osobne `ilike` (a nie `.or(...)` na dwóch kolumnach):
 * PostgREST parsuje przecinek w wartości filtra jako separator warunków,
 * więc wyszukiwanie "a,b" przez `.or` zwracałoby błąd 400 albo cichy
 * niepoprawny wynik. Dwa zapytania i merge w JS są odporne na dowolny tekst.
 */
async function searchProfiles(
  admin: SupabaseClient,
  pattern: string
): Promise<SearchResult[]> {
  // Zapytanie po nazwie ma najwęższy zestaw kolumn, żeby działało na każdej
  // wersji schematu, którą możemy spotkać (w tym pre-0013).
  const byName = await admin
    .from('profiles')
    .select('id, display_name, avatar_url')
    .ilike('display_name', pattern)
    .limit(SEARCH_LIMIT);

  if (byName.error) {
    logServerError('api/users/search:GET:name', byName.error);
  }

  // Zapytanie po handle wymaga migracji 0013. Jeśli kolumny nie ma —
  // logujemy ostrzeżenie i wracamy do wyników po nazwie; endpoint działa
  // dokładnie jak przed feature'em.
  const byHandle = await admin
    .from('profiles')
    .select('id, display_name, avatar_url, handle')
    .ilike('handle', pattern)
    .limit(SEARCH_LIMIT);

  if (
    byHandle.error &&
    !isMissingColumnError(byHandle.error.message, 'handle')
  ) {
    logServerError('api/users/search:GET:handle', byHandle.error);
  }

  const merged = new Map<string, SearchResult>();

  for (const row of (byName.data ?? []) as SearchResult[]) {
    merged.set(row.id, {
      id: row.id,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      handle: null,
    });
  }

  if (!byHandle.error) {
    for (const row of (byHandle.data ?? []) as SearchResult[]) {
      merged.set(row.id, {
        id: row.id,
        display_name: row.display_name,
        avatar_url: row.avatar_url,
        handle: row.handle ?? null,
      });
    }
  }

  return [...merged.values()].slice(0, SEARCH_LIMIT);
}

export async function GET(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ results: [] });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_QUERY_LENGTH);

  // Wyszukiwanie po nazwie lub handle. Zapytania wyglądające jak adres e-mail
  // (zawierające "@") są odrzucane — nie da się sondować bazy adresami.
  // Handles nie zawierają "@", więc ten warunek ich nie blokuje.
  if (q.length < 2 || q.includes('@')) {
    return NextResponse.json({ results: [] });
  }

  const admin = createServiceClient();
  // `%` i `_` w zapytaniu to znaki, które użytkownik faktycznie wpisał, a nie
  // wildcardy — escapujemy je przed opakowaniem w `%…%`.
  const pattern = `%${escapeLikePattern(q)}%`;

  const all = await searchProfiles(admin, pattern);

  // Odfiltrowujemy konta bez nazwy TYLKO jeśli nie mają też handle — inaczej
  // konto bez `display_name` ale z pasującym handle byłoby niewidoczne.
  // Na starej bazie `handle` jest zawsze `null`, więc filtr zachowuje się
  // dokładnie jak przed feature'em.
  const results = all.filter(
    (p) =>
      (typeof p.display_name === 'string' && p.display_name.trim() !== '') ||
      (typeof p.handle === 'string' && p.handle.length > 0)
  );

  return NextResponse.json({ results });
}
