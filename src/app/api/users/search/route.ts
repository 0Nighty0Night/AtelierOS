import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';

interface SearchResult {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  matched_on: 'name' | 'email';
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
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const admin = createServiceClient();
  const pattern = `%${q}%`;

  const [byName, byEmail] = await Promise.all([
    admin
      .from('profiles')
      .select('id, display_name, avatar_url, email')
      .ilike('display_name', pattern)
      .limit(20),
    admin
      .from('profiles')
      .select('id, display_name, avatar_url, email')
      .ilike('email', pattern)
      .limit(20),
  ]);

  const map = new Map<string, SearchResult>();

  function addRow(
    p: {
      id: string;
      display_name: string | null;
      avatar_url: string | null;
      email: string | null;
    },
    matched_on: 'name' | 'email'
  ) {
    if (map.has(p.id)) return;
    const emailPrefix = p.email ? String(p.email).split('@')[0] : null;
    map.set(p.id, {
      id: p.id,
      display_name: p.display_name ?? emailPrefix,
      avatar_url: p.avatar_url,
      matched_on,
    });
  }

  for (const p of byName.data ?? []) addRow(p as never, 'name');
  for (const p of byEmail.data ?? []) addRow(p as never, 'email');

  const results = Array.from(map.values()).slice(0, 20);
  return NextResponse.json({ results });
}
