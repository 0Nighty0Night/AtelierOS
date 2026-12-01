import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';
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
 * `handle` (migration 0012) is deliberately public: it is a derived,
 * non-PII identifier users share to be found without exposing a name or an
 * e-mail address. It sits in this allow-list on purpose.
 *
 * Posts are intentionally NOT returned here — they live behind `/api/posts`
 * which already handles enrichment (likes, comments, authors, sorting).
 * Keeping the two endpoints decoupled means this one stays a simple profile
 * lookup, and the profile page can render fresh posts whenever it refreshes.
 */
const PROFILE_COLUMNS_FULL =
  'id, display_name, bio, avatar_url, banner_url, created_at, ' +
  'skills, streak_count, streak_last_date, handle, ' +
  'tagline, location, website_url, instagram_handle, artstation_handle, ' +
  'mediums, styles, influences, open_for_commissions, ' +
  'profile_accent, profile_banner_pattern, pinned_post_id, featured_skill_keys';

/**
 * Artistic columns but *no* handle — the exact profile shape that existed
 * between migrations 0010 and 0011. Used as a middle fallback so that
 * installing 0012 in a fresh environment where 0012 has not been run yet
 * does NOT regress existing 0010 users to the legacy profile page.
 */
const PROFILE_COLUMNS_ARTISTIC =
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

/**
 * Reads the public profile, degrading gracefully when a migration is behind:
 *
 *   1. full (handle + artistic)   — 0012 and later
 *   2. artistic, no handle        — 0010–0011
 *   3. legacy                     — pre-0010
 *
 * The tiered fallback matters: collapsing straight to legacy on *any*
 * missing-column error would regress 0010 users to a profile page without
 * their artistic fields the moment a handle lookup misses.
 */
async function fetchProfileRow(admin: SupabaseClient, id: string) {
  const withHandle = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS_FULL)
    .eq('id', id)
    .maybeSingle();

  if (!withHandle.error) return withHandle;
  if (!isMissingColumnError(withHandle.error.message)) return withHandle;

  const artistic = await admin
    .from('profiles')
    .select(PROFILE_COLUMNS_ARTISTIC)
    .eq('id', id)
    .maybeSingle();

  if (!artistic.error) {
    console.warn(
      '[api/users/[id]] brak kolumny handle (migracja 0012) — używam SELECT bez handle.'
    );
    return artistic;
  }
  if (!isMissingColumnError(artistic.error.message)) return artistic;

  console.warn(
    '[api/users/[id]] brak kolumn z migracji 0010 — używam legacy SELECT.'
  );
  return admin
    .from('profiles')
    .select(PROFILE_COLUMNS_LEGACY)
    .eq('id', id)
    .maybeSingle();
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
    const result = await fetchProfileRow(admin, id);

    if (result.error) {
      logServerError('api/users/[id]:GET', result.error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
    if (!result.data) {
      return NextResponse.json(
        { error: 'Nie znaleziono profilu.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ profile: result.data });
  } catch (e) {
    logServerError('api/users/[id]:GET:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
