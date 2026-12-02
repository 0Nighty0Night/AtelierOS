import 'server-only';

import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';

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
 * `bannedResponseIfBanned(admin, user.id)` na starcie handlera `POST` i —
 * gdy zwróci `NextResponse` — od razu `return`.
 */

export const BANNED_ERROR_MESSAGE = 'Konto jest zbanowane.';

/**
 * Zwraca `true`, gdy profil zalogowanego użytkownika ma `is_banned = true`.
 *
 * Brak kolumny `is_banned` (migracja 0016 nieruchomiona) albo błąd sieci /
 * PostgREST → `false`. Uzasadnienie: jeśli instalacja nie ma mechanizmu
 * banowania, nie ma czego egzekwować — blokowanie w tej sytuacji tylko
 * psułoby świeże bazy.
 *
 * `admin` to klient `service_role` — RLS go nie ogranicza, więc odczyt
 * `is_banned` niezależnie od polityk SELECT na `profiles` zawsze działa.
 */
export async function isUserBanned(
  admin: SupabaseClient,
  userId: string
): Promise<boolean> {
  if (!userId) return false;

  const { data, error } = await admin
    .from('profiles')
    .select('is_banned')
    .eq('id', userId)
    .maybeSingle();

  if (error) return false;

  return (data as { is_banned?: boolean } | null)?.is_banned === true;
}

/**
 * Wygodny wrapper dla endpointów. Zwraca gotową odpowiedź 403, gdy user
 * jest zbanowany, albo `null`, gdy można kontynuować.
 *
 * Wzorzec użycia:
 *
 *   const admin = createServiceClient();
 *   const banned = await bannedResponseIfBanned(admin, user.id);
 *   if (banned) return banned;
 *
 * …i dalej logika insertu bez zmian.
 */
export async function bannedResponseIfBanned(
  admin: SupabaseClient,
  userId: string
): Promise<NextResponse | null> {
  if (await isUserBanned(admin, userId)) {
    return NextResponse.json(
      { error: BANNED_ERROR_MESSAGE },
      { status: 403 }
    );
  }
  return null;
}
