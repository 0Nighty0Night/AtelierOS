import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/** Publiczne: aktywne, niewygasłe ogłoszenia (max 3) do paska w layoucie. */
export async function GET() {
  const { data, error } = await createServiceClient()
    .from('site_announcements')
    .select('id, message, level, ends_at')
    .eq('active', true)
    .order('created_at', { ascending: false })
    .limit(10);
  const now = Date.now();
  const items = error
    ? []
    : (data ?? [])
        .filter((a) => !a.ends_at || new Date(a.ends_at).getTime() > now)
        .slice(0, 3)
        .map(({ id, message, level }) => ({ id, message, level }));
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
