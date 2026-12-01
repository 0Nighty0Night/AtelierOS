import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { logServerError } from '@/lib/api-errors';
import { escapeLikePattern } from '@/lib/like-escape';

export const runtime = 'nodejs';

interface SearchResult {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

const MAX_QUERY_LENGTH = 100;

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

  // Wyszukiwanie wyłącznie po nazwie. Zapytania wyglądające jak adres e-mail
  // (zawierające "@") są odrzucane — nie da się sondować bazy adresami.
  if (q.length < 2 || q.includes('@')) {
    return NextResponse.json({ results: [] });
  }

  const admin = createServiceClient();
  // `%` and `_` inside the query are literal characters the user typed, not
  // wildcards — escape them before wrapping in `%…%`.
  const pattern = `%${escapeLikePattern(q)}%`;

  const { data, error } = await admin
    .from('profiles')
    .select('id, display_name, avatar_url')
    .ilike('display_name', pattern)
    .limit(20);

  if (error) {
    logServerError('api/users/search:GET', error);
    return NextResponse.json({ results: [] });
  }

  const results: SearchResult[] = (data ?? [])
    .filter(
      (p) => typeof p.display_name === 'string' && p.display_name.trim() !== ''
    )
    .map((p) => ({
      id: p.id as string,
      display_name: (p.display_name as string | null) ?? null,
      avatar_url: (p.avatar_url as string | null) ?? null,
    }));

  return NextResponse.json({ results });
}
