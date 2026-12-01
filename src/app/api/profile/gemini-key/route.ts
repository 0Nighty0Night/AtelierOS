import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { encryptText } from '@/lib/crypto';
import {
  GENERIC_ERROR,
  INVALID_INPUT,
  logServerError,
} from '@/lib/api-errors';
import { aiKeySchema } from '@/lib/schemas';

export const runtime = 'nodejs';

const MISSING_TABLE_HINT =
  'Brak tabeli "public.profiles" w bazie Supabase. Uruchom migrację z pliku ' +
  'supabase/migrations/0001_init.pgsql w Supabase → SQL Editor → Run, potem ' +
  'wykonaj "select pg_notify(\'pgrst\', \'reload schema\');" i odśwież stronę.';

const MISSING_GROQ_COLUMNS_HINT =
  'Brak kolumn Groq w tabeli profiles. Uruchom migrację ' +
  "supabase/migrations/0006_groq.pgsql w Supabase → SQL Editor, potem " +
  '"select pg_notify(\'pgrst\', \'reload schema\');" i odśwież stronę.';

/**
 * Turns a raw Postgres/PostgREST error into a short, user-safe operator hint.
 * The raw message is NEVER returned to the client — it is logged separately
 * via `logServerError`. Unknown errors fall back to `GENERIC_ERROR`.
 */
function describeError(message: string): string {
  if (
    message.includes('Could not find the table') ||
    message.includes('schema cache') ||
    message.includes('relation "public.profiles" does not exist')
  ) {
    return MISSING_TABLE_HINT;
  }
  if (
    message.includes('column') &&
    message.includes('does not exist') &&
    (message.includes('groq') || message.includes('ai_provider'))
  ) {
    return MISSING_GROQ_COLUMNS_HINT;
  }
  return GENERIC_ERROR;
}

interface KeysState {
  gemini: boolean;
  groq: boolean;
  provider: 'gemini' | 'groq';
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
      .select('ai_provider, gemini_api_key_encrypted, groq_api_key_encrypted')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      logServerError('api/profile/gemini-key:GET', error);
      return NextResponse.json(
        { error: describeError(error.message) },
        { status: 500 }
      );
    }

    // The encrypted blobs stay on the server — only presence flags go out.
    const state: KeysState = {
      gemini: !!(data && data.gemini_api_key_encrypted),
      groq: !!(data && data.groq_api_key_encrypted),
      provider: data?.ai_provider === 'groq' ? 'groq' : 'gemini',
    };
    return NextResponse.json(state);
  } catch (e) {
    logServerError('api/profile/gemini-key:GET:unhandled', e);
    const message = e instanceof Error ? e.message : '';
    return NextResponse.json(
      { error: describeError(message) },
      { status: 500 }
    );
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

  const rawBody = await req.json().catch(() => null);
  const parsed = aiKeySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const { provider, apiKey } = parsed.data;

  try {
    const admin = createServiceClient();
    const encrypted = apiKey ? encryptText(apiKey) : null;

    const patch =
      provider === 'groq'
        ? { groq_api_key_encrypted: encrypted }
        : { gemini_api_key_encrypted: encrypted };

    const { error } = await admin
      .from('profiles')
      .upsert(
        { id: user.id, ...patch, ai_provider: provider },
        { onConflict: 'id' }
      );

    if (error) {
      logServerError('api/profile/gemini-key:POST:upsert', error);
      return NextResponse.json(
        { error: describeError(error.message) },
        { status: 500 }
      );
    }

    // Never echo the key (or its ciphertext) back.
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/profile/gemini-key:POST:unhandled', e);
    const message = e instanceof Error ? e.message : '';
    return NextResponse.json(
      { error: describeError(message) },
      { status: 500 }
    );
  }
}
