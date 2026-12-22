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
import { checkRateLimit } from '@/lib/rate-limit';
import { accountBlockResponse } from '@/lib/ban-check';
import { forbiddenIfCommunity } from '@/lib/workspace-server';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/**
 * Diagnostics for this endpoint deliberately never reach the client. Earlier
 * versions returned operator hints that quoted table ("profiles") and column
 * ("gemini_api_key_encrypted", "ai_provider") names — useful during setup,
 * but that is schema disclosure for anyone with an account. The raw error is
 * logged server-side via `logServerError`; the user always gets a generic
 * Polish message.
 */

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
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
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
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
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

  // Wariant Community nie korzysta z AI (plan §10.1, §13).
  const db = createServiceClient();
  const blocked = await accountBlockResponse(db, user.id, { adultsOnly: true });
  if (blocked) return blocked;
  const notForCommunity = await forbiddenIfCommunity(db, user.id);
  if (notForCommunity) return notForCommunity;

  const limitResult = checkRateLimit('aiKeys', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const rawBody = await readJson(req);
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
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    // Never echo the key (or its ciphertext) back.
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/profile/gemini-key:POST:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
