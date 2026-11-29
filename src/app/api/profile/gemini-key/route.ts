import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { encryptText } from '@/lib/crypto';

export const runtime = 'nodejs';

const MISSING_TABLE_HINT =
  'Brak tabeli "public.profiles" w bazie Supabase. Uruchom migrację z pliku ' +
  'supabase/migrations/0001_init.pgsql w Supabase → SQL Editor → Run, potem ' +
  'wykonaj "notify pgrst, \'reload schema\';" i odśwież stronę.';

function describeError(message: string): string {
  if (
    message.includes('Could not find the table') ||
    message.includes('schema cache') ||
    message.includes('relation "public.profiles" does not exist')
  ) {
    return MISSING_TABLE_HINT;
  }
  return message;
}

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany' }, { status: 401 });
  }

  try {
    const admin = createServiceClient();
    const { data, error } = await admin
      .from('profiles')
      .select('gemini_api_key_encrypted')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: describeError(error.message) },
        { status: 500 }
      );
    }

    return NextResponse.json({
      hasKey: !!(data && data.gemini_api_key_encrypted),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Nieznany błąd';
    return NextResponse.json({ error: describeError(message) }, { status: 500 });
  }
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

  try {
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
      return NextResponse.json(
        { error: describeError(error.message) },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Nieznany błąd';
    return NextResponse.json({ error: describeError(message) }, { status: 500 });
  }
}
