import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { encryptText } from '@/lib/crypto';

export const runtime = 'nodejs';

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany' }, { status: 401 });
  }

  const admin = createServiceClient();
  const { data, error } = await admin
    .from('profiles')
    .select('gemini_api_key_encrypted')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    hasKey: !!(data && data.gemini_api_key_encrypted),
  });
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';

  const admin = createServiceClient();
  const encrypted = apiKey ? encryptText(apiKey) : null;

  const { error } = await admin
    .from('profiles')
    .upsert(
      {
        id: user.id,
        gemini_api_key_encrypted: encrypted,
      },
      { onConflict: 'id' }
    );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
