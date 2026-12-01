/**
 * Escapes Postgres LIKE/ILIKE metacharacters in a user-supplied substring.
 *
 * Supabase's `.ilike()` forwards the pattern verbatim to PostgREST →
 * Postgres, where `%` matches any run of characters and `_` matches exactly
 * one. Without escaping, a query like `%` turns the search into "every
 * profile" and `a_c` silently matches `abc`, `axc`, … — both are behavioural
 * surprises at best and a light form of data probing at worst.
 *
 * Postgres uses `\` as the default LIKE escape character, so prefixing `\`,
 * `%` and `_` with a backslash turns them into literals. The backslash must
 * be escaped too, otherwise `\%` in the input would *un*-escape itself.
 *
 * The caller is still responsible for wrapping the result in `%…%` — that
 * wrapping is the intended "contains" semantics; only the inside is escaped.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch: string) => `\\${ch}`);
}
