/**
 * Eksport danych konta (GET /api/settings/export) i potwierdzenie usunięcia
 * konta (POST /api/settings/delete-account). Czysta logika, bez Supabase —
 * route'y tylko wykonują zapytania według tej specyfikacji.
 */

export const EXPORT_FORMAT = 'atelieros-export';
export const EXPORT_VERSION = 1;

/** Ile wierszy na stronę (domyślny limit PostgREST to 1000). */
export const EXPORT_PAGE_SIZE = 1000;
/** Twardy limit stron na tabelę, żeby jedno konto nie zjadło pamięci serwera. */
export const EXPORT_MAX_PAGES = 50;

export interface ExportSource {
  /** Klucz w pliku eksportu. */
  key: string;
  table: string;
  /** Kolumny z id użytkownika; wiersz trafia do eksportu, gdy pasuje któraś. */
  match: readonly string[];
  /** Stabilna kolejność do stronicowania (klucz główny lub unikalny). */
  order: readonly string[];
  /** Kolumny, których nie oddajemy (sekrety, dane administracji). */
  omit?: readonly string[];
}

/**
 * Wszystko, co użytkownik sam utworzył albo co dotyczy wyłącznie jego.
 * Celowo pominięte: push_subscriptions (sekrety urządzenia), bans,
 * admin_notes, admin_actions (dane administracji), cudze oceny jego prac
 * z identyfikatorem oceniającego (eksport dodaje je osobno, bez `rater_id`).
 */
export const EXPORT_SOURCES: readonly ExportSource[] = [
  {
    key: 'profile',
    table: 'profiles',
    match: ['id'],
    order: ['id'],
    omit: ['gemini_api_key_encrypted', 'groq_api_key_encrypted', 'banned_by'],
  },
  {
    key: 'account_declaration',
    table: 'account_declarations',
    match: ['user_id'],
    order: ['user_id'],
  },
  {
    key: 'legal_requests',
    table: 'legal_requests',
    match: ['requester_id'],
    order: ['id'],
    omit: ['resolved_by'],
  },
  {
    key: 'moderation_decisions',
    table: 'moderation_decisions',
    match: ['user_id'],
    order: ['id'],
    omit: ['admin_id'],
  },
  { key: 'gallery_items', table: 'gallery_items', match: ['user_id'], order: ['id'] },
  { key: 'posts', table: 'posts', match: ['user_id'], order: ['id'], omit: ['curated_by'] },
  { key: 'post_comments', table: 'post_comments', match: ['user_id'], order: ['id'] },
  { key: 'post_likes', table: 'post_likes', match: ['user_id'], order: ['post_id', 'user_id'] },
  {
    key: 'post_reactions',
    table: 'post_reactions',
    match: ['user_id'],
    order: ['post_id', 'user_id', 'kind'],
  },
  { key: 'practice_sessions', table: 'practice_sessions', match: ['user_id'], order: ['id'] },
  { key: 'drawing_sessions', table: 'drawing_sessions', match: ['user_id'], order: ['id'] },
  { key: 'backlog_items', table: 'backlog_items', match: ['user_id'], order: ['id'] },
  {
    key: 'challenge_progress',
    table: 'challenge_progress',
    match: ['user_id'],
    order: ['challenge_id', 'user_id', 'day'],
  },
  { key: 'reference_boards', table: 'reference_boards', match: ['user_id'], order: ['id'] },
  { key: 'community_works', table: 'community_works', match: ['user_id'], order: ['id'] },
  {
    key: 'community_ratings_given',
    table: 'community_ratings',
    match: ['rater_id'],
    order: ['work_id', 'rater_id'],
  },
  { key: 'work_notes', table: 'work_notes', match: ['user_id'], order: ['id'] },
  { key: 'thoughts', table: 'thoughts', match: ['user_id'], order: ['id'] },
  { key: 'chat_messages', table: 'chat_messages', match: ['user_id'], order: ['id'] },
  { key: 'messages', table: 'messages', match: ['sender_id', 'recipient_id'], order: ['id'] },
  {
    key: 'message_likes',
    table: 'message_likes',
    match: ['user_id'],
    order: ['message_id', 'user_id'],
  },
  { key: 'chat_groups_created', table: 'chat_groups', match: ['created_by'], order: ['id'] },
  {
    key: 'chat_group_memberships',
    table: 'chat_group_members',
    match: ['user_id'],
    order: ['group_id', 'user_id'],
  },
  {
    key: 'chat_group_messages_sent',
    table: 'chat_group_messages',
    match: ['sender_id'],
    order: ['id'],
  },
  {
    key: 'friendships',
    table: 'friendships',
    match: ['requester_id', 'addressee_id'],
    order: ['id'],
  },
  {
    key: 'follows',
    table: 'follows',
    match: ['follower_id', 'followee_id'],
    order: ['follower_id', 'followee_id'],
  },
  { key: 'notifications', table: 'notifications', match: ['user_id'], order: ['id'] },
  { key: 'reports_sent', table: 'reports', match: ['reporter_id'], order: ['id'], omit: ['resolved_by'] },
];

/** Oceny cudzych osób na pracach użytkownika — bez tożsamości oceniającego. */
export const RECEIVED_RATINGS_OMIT: readonly string[] = ['rater_id'];

/** Filtr PostgREST `or=(...)` dla kolumn z id użytkownika. */
export function matchFilter(match: readonly string[], userId: string): string {
  return match.map((col) => `${col}.eq.${userId}`).join(',');
}

export function omitColumns<T extends Record<string, unknown>>(
  row: T,
  omit: readonly string[] | undefined
): Record<string, unknown> {
  if (!omit || omit.length === 0) return { ...row };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (!omit.includes(k)) out[k] = v;
  }
  return out;
}

/** Nazwa pliku do pobrania, np. `atelieros-export-2026-12-20.json`. */
export function exportFilename(now: Date = new Date()): string {
  return `atelieros-export-${now.toISOString().slice(0, 10)}.json`;
}

/**
 * Czy wpisany adres potwierdza usunięcie konta. Porównanie bez wielkości
 * liter i spacji na brzegach; brak adresu na koncie = nigdy nie pasuje.
 */
export function emailConfirms(typed: string, accountEmail: string | null | undefined): boolean {
  if (!accountEmail) return false;
  const a = typed.trim().toLowerCase();
  return a.length > 0 && a === accountEmail.trim().toLowerCase();
}
