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
 * `is_admin` / `is_banned` (migration 0014) are public booleans that drive
 * the badge shown next to the user's name. Exposing the flag itself is
 * harmless; what stays private is `banned_reason`, `banned_at`, `banned_by`
 * — those belong to the admin panel and are served by `/api/admin/*` only.
 *
 * Posts are intentionally NOT returned here — they live behind `/api/posts`
 * which already handles enrichment (likes, comments, authors, sorting).
 * Keeping the two endpoints decoupled means this one stays a simple profile
 * lookup, and the profile page can render fresh posts whenever it refreshes.
 */

const ADMIN_COLUMNS = 'is_admin, is_banned';

const PROFILE_COLUMNS_FULL =
  'id, display_name, bio, avatar_url, banner_url, created_at, ' +
  'skills, streak_count, streak_last_date, handle, ' +
  'tagline, location, website_url, instagram_handle, artstation_handle, ' +
  'mediums, styles, influences, open_for_commissions, ' +
  'profile_accent, profile_banner_pattern, pinned_post_id, featured_skill_keys, ' +
  ADMIN_COLUMNS;

/**
 * Artistic + admin, but *no* handle — for a DB where 0014 has been applied
 * but 0012 has not (e.g. a fresh environment that only ran the migrations
 * actually required by the feature being tested).
 */
const PROFILE_COLUMNS_ADMIN_NO_HANDLE =
  'id, display_name, bio, avatar_url, banner_url, created_at, ' +
  'skills, streak_count, streak_last_date, ' +
  'tagline, location, website_url, instagram_handle, artstation_handle, ' +
  'mediums, styles, influences, open_for_commissions, ' +
  'profile_accent, profile_banner_pattern, pinned_post_id, featured_skill_keys, ' +
  ADMIN_COLUMNS;

/**
 * Artistic + handle, but *no* admin columns — the exact shape between
 * migrations 0010 and 0014. Kept as an explicit fallback so installing 0014
 * in an environment where 0014 has not been run yet does NOT regress the
 * `handle` chip that 0012 users already see.
 */
const PROFILE_COLUMNS_ARTISTIC =
  'id, display_name, bio, avatar_url, banner_url, created_at, ' +
  'skills, streak_count, streak_last_date, handle, ' +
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
 *   1. full (handle + artistic + admin) — 0014 and later
 *   2. artistic + admin, no handle      — 0014, missing 0012
 *   3. artistic + handle, no admin      — 0012, missing 0014
 *   4. legacy                            — pre-0010
 *
 * The four-tier chain matters because "missing column" errors do not
 * distinguish WHICH group of columns is behind. Falling straight from full
 * to "artistic without handle" would silently take the `@handle` chip away
 * from users who simply hadn't run 0014 yet, and falling straight to legacy
 * would take all artistic fields away from any user whose DB was partly
 * migrated. Each tier is reachable only via a real "column does not exist"
 * signal, so the cost is bounded (at most 4 sequential broken queries, and
 * only on a partially-migrated environment).
 */
async function fetchProfileRow(admin: SupabaseClient, id: string) {
  const tiers: string[] = [
    PROFILE_COLUMNS_FULL,
    PROFILE_COLUMNS_ADMIN_NO_HANDLE,
    PROFILE_COLUMNS_ARTISTIC,
    PROFILE_COLUMNS_LEGACY,
  ];

  let lastResult = await admin
    .from('profiles')
    .select(tiers[0])
    .eq('id', id)
    .maybeSingle();

  if (!lastResult.error) return lastResult;
  if (!isMissingColumnError(lastResult.error.message)) return lastResult;

  for (let i = 1; i < tiers.length; i++) {
    lastResult = await admin
      .from('profiles')
      .select(tiers[i])
      .eq('id', id)
      .maybeSingle();
    if (!lastResult.error) {
      console.warn(
        `[api/users/[id]] falling back to profile tier ${i + 1}/${tiers.length} (migration behind)`
      );
      return lastResult;
    }
    if (!isMissingColumnError(lastResult.error.message)) return lastResult;
  }

  return lastResult;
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

    // `result.data` jest tu runtime'owo zwykłym wierszem (błąd i `null`
    // wykluczyliśmy wyżej), ale supabase-js typuje `data` jako unię
    // `Row | GenericStringError | null`, bo lista kolumn w `.select(...)`
    // przyszła ze zmiennej (`tiers[i]`) — biblioteka nie potrafi wywnioskować
    // kształtu wiersza z dynamicznego stringa. `String` z `GenericStringError`
    // nie ma sygnatury indeksu, więc bezpośrednie `as Record<string, unknown>`
    // jest odrzucane przez TS 5.6+ (TS2352). Cast przez `unknown` jest tutaj
    // bezpieczny i mówi kompilatorowi dokładnie to, co wiemy runtime'owo.
    //
    // `is_admin` / `is_banned` domyślnie `false` gdy tier ich nie zawierał
    // (baza bez 0014). Dzięki temu UI nie musi rozróżniać „brak kolumny"
    // od „false" — odznaka po prostu się nie renderuje, ale kontrakt JSON
    // pozostaje stabilny.
    const row = result.data as unknown as Record<string, unknown>;
    const profile = {
      ...row,
      is_admin: row.is_admin === true,
      is_banned: row.is_banned === true,
    };

    return NextResponse.json({ profile });
  } catch (e) {
    logServerError('api/users/[id]:GET:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
