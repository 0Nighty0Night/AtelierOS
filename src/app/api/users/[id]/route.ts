import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import {
  GENERIC_ERROR,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';

export const runtime = 'nodejs';

/**
 * Public columns only. Never expose PII or internal config fields
 * (email, gemini_api_key_encrypted, groq_api_key_encrypted, custom_theme,
 * custom_tokens, gemini_model, mentor_status, activation_date, theme_id).
 *
 * Posts are intentionally NOT returned here — they live behind `/api/posts`
 * which already handles enrichment (likes, comments, authors, sorting).
 * Keeping the two endpoints decoupled means this one stays a simple profile
 * lookup, and the profile page can render fresh posts whenever it refreshes.
 */
const PROFILE_COLUMNS_FULL =
  'id, display_name, bio, avatar_url, banner_url, created_at, ' +
  'skills, streak_count, streak_last_date, ' +
  'tagline, location, website_url, instagram_handle, artstation_handle, ' +
  'mediums, styles, influences, open_for_commissions, ' +
  'profile_accent, profile_banner_pattern, pinned_post_id, featured_skill_keys';

const PROFILE_COLUMNS_LEGACY =
  'id, display_name, bio, avatar_url, banner_url, created_at, ' +
  'skills, streak_count, streak_last_date';

function isMissingColumnError(message: string): boolean {
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id || !uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: invalidInputMessage('id') },
      { status: 400 }
    );
  }

  try {
    const admin = createServiceClient();

    const primary = await admin
      .from('profiles')
      .select(PROFILE_COLUMNS_FULL)
      .eq('id', id)
      .maybeSingle();

    let data: Record<string, unknown> | null =
      (primary.data as Record<string, unknown> | null) ?? null;
    let error = primary.error;

    // Fallback: baza bez migracji 0010 — publiczny profil nadal działa,
    // po prostu bez pól artystycznych (ProfileIdentity obsługuje undefined).
    if (error && isMissingColumnError(error.message)) {
      console.warn(
        '[api/users/[id]] brak kolumn z migracji 0010, używam legacy SELECT.'
      );
      const fallback = await admin
        .from('profiles')
        .select(PROFILE_COLUMNS_LEGACY)
        .eq('id', id)
        .maybeSingle();
      data = (fallback.data as Record<string, unknown> | null) ?? null;
      error = fallback.error;
    }

    if (error) {
      logServerError('api/users/[id]:GET', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json(
        { error: 'Nie znaleziono profilu.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ profile: data });
  } catch (e) {
    logServerError('api/users/[id]:GET:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
