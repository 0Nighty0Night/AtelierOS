/**
 * Age and terms declaration. Pure logic shared by the API, the gate and tests.
 *
 * 16: the age from which a person in Poland can consent to online services
 *     without a guardian (GDPR art. 8). Below it we would need a verified
 *     guardian consent, so there is no account below 16.
 * 18: the minimum age in the terms of both AI providers (Gemini API, Groq).
 */
export const MIN_AGE = 16;
export const AI_MIN_AGE = 18;

/** Bump on a significant change: every user is asked to accept again. */
export const TERMS_VERSION = '2026-12-22';

/** A wrong year typed by mistake can be corrected after a day. */
export const REFUSAL_RETRY_MS = 24 * 60 * 60 * 1000;

export interface DeclarationRow {
  birth_date: string | null;
  terms_version: string | null;
  refused_at: string | null;
}

/** A moderation decision the user has not confirmed reading yet. */
export interface ModerationNotice {
  id: string;
  action: 'post_removed' | 'posts_removed' | 'comment_removed' | 'account_suspended' | 'contest_disqualified';
  ground: 'terms' | 'law';
  reason: string;
  excerpt: string | null;
  created_at: string;
}

/** Answer of `GET /api/account/declaration`. */
export interface AccountState {
  status: DeclarationStatus;
  adult: boolean;
  notices: ModerationNotice[];
}

export type DeclarationStatus = 'missing' | 'reaccept' | 'refused' | 'ok';

/** Accepts only a real calendar date written as YYYY-MM-DD, from 1900 to today. */
export function parseBirthDate(value: unknown, now: Date = new Date()): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return value >= '1900-01-01' && date <= now ? value : null;
}

/** Full years on `now` (UTC). */
export function ageOn(birthDate: string, now: Date = new Date()): number {
  const [y, m, d] = birthDate.split('-').map(Number);
  const beforeBirthday =
    now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d);
  return now.getUTCFullYear() - y - (beforeBirthday ? 1 : 0);
}

export function declarationState(
  row: DeclarationRow | null,
  now: Date = new Date()
): { status: DeclarationStatus; adult: boolean } {
  if (row?.refused_at) {
    const expired = now.getTime() - new Date(row.refused_at).getTime() >= REFUSAL_RETRY_MS;
    return { status: expired ? 'missing' : 'refused', adult: false };
  }
  if (!row?.birth_date) return { status: 'missing', adult: false };
  return {
    status: row.terms_version === TERMS_VERSION ? 'ok' : 'reaccept',
    adult: ageOn(row.birth_date, now) >= AI_MIN_AGE,
  };
}
