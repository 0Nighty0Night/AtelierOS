import 'server-only';

import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { GENERIC_ERROR, logServerError } from '@/lib/api-errors';
import { declarationState, type DeclarationRow } from '@/lib/declaration';

/**
 * Centralny guard banowania dla endpointów piszących przez `service_role`.
 *
 * DLACZEGO OSOBNY PLIK
 * --------------------
 * Migracja `0016_admin.sql` + `0020_ban_enforcement.sql` egzekwują ban
 * w dwóch warstwach:
 *   • trigger `enforce_not_banned` na sześciu tabelach (posts,
 *     post_comments, messages, thoughts, gallery_items, chat_group_messages),
 *   • polityki RLS na posts / post_comments / (po 0021) pozostałych.
 *
 * Obie warstwy działają TYLKO wtedy, gdy w kontekście zapytania jest
 * `auth.uid()` — czyli gdy INSERT leci z klienta usera. Endpointy
 * serwerowe, które piszą przez `createServiceClient()`, mają `auth.uid()
 * = NULL`, więc trigger zwraca `new` bez sprawdzenia, a RLS jest pomijany.
 * Dla nich potrzebna jest trzecia warstwa: jawny check w kodzie aplikacji.
 *
 * Ten plik daje tę warstwę w jednym miejscu. Endpointy wołają
 * `accountBlockResponse(admin, user.id)` na starcie handlera `POST` i —
 * gdy zwróci `NextResponse` — od razu `return`.
 */

export const BANNED_ERROR_MESSAGE = 'Konto jest zbanowane.';
export const DECLARATION_REQUIRED = 'Najpierw podaj datę urodzenia i zaakceptuj regulamin.';
export const UNDERAGE_ERROR = 'To konto nie spełnia wymogu wieku.';
export const ADULTS_ONLY = 'Funkcje AI są dostępne od 18 lat.';

/** Column or table missing: a database without the optional migration. */
const MISSING_SCHEMA = new Set(['42703', '42P01', 'PGRST204', 'PGRST205']);

function denied(error: string, status = 403): NextResponse {
  return NextResponse.json({ error }, { status });
}

/**
 * Ban only, without the declaration. Used where an account that has not
 * declared an age must still be served (declaring it, deleting the account).
 * Fails closed: a database error is a refusal, not a free pass.
 */
export async function bannedResponseIfBanned(
  admin: SupabaseClient,
  userId: string
): Promise<NextResponse | null> {
  const { data, error } = await admin
    .from('profiles')
    .select('is_banned')
    .eq('id', userId)
    .maybeSingle();
  if (error && !MISSING_SCHEMA.has(error.code)) {
    logServerError('ban-check', error);
    return denied(GENERIC_ERROR, 503);
  }
  return data?.is_banned === true ? denied(BANNED_ERROR_MESSAGE) : null;
}

export async function readDeclaration(admin: SupabaseClient, userId: string) {
  const { data, error } = await admin
    .from('account_declarations')
    .select('birth_date, terms_version, refused_at')
    .eq('user_id', userId)
    .maybeSingle();
  return { row: (data as DeclarationRow | null) ?? null, error };
}

/**
 * Gate for every endpoint that writes with `service_role`: not banned, age
 * declared and current terms accepted.
 *
 *   const blocked = await accountBlockResponse(admin, user.id);
 *   if (blocked) return blocked;
 */
export async function accountBlockResponse(
  admin: SupabaseClient,
  userId: string,
  { adultsOnly = false }: { adultsOnly?: boolean } = {}
): Promise<NextResponse | null> {
  const [banned, declaration] = await Promise.all([
    bannedResponseIfBanned(admin, userId),
    readDeclaration(admin, userId),
  ]);
  if (banned) return banned;
  if (declaration.error) {
    logServerError('account-declaration', declaration.error);
    return denied(GENERIC_ERROR, 503);
  }
  const { status, adult } = declarationState(declaration.row);
  if (status === 'refused') return denied(UNDERAGE_ERROR);
  if (status !== 'ok') return denied(DECLARATION_REQUIRED);
  return adultsOnly && !adult ? denied(ADULTS_ONLY) : null;
}
