'use client';

/**
 * Klient do operacji administracyjnych. Wszystkie funkcje mówią do
 * /api/admin/* — serwer tam sprawdza `requireAdmin()` (sesja + flaga
 * `is_admin` w bazie), więc to NIE jest miejsce na weryfikację uprawnień.
 */

import type { TranslationKey } from '@/lib/i18n';
import type { LegalRequest } from '@/lib/legal';

export interface AdminOverviewBanned {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  banned_at: string | null;
  banned_reason: string | null;
}

/**
 * Snapshot statystyk panelu. Wszystkie pola są liczone `count(*)` po
 * stronie serwera (service-role, omija RLS):
 *  • `banned` — konta z `profiles.is_banned = true`,
 *  • `admins` — konta z `profiles.is_admin = true`,
 *  • `posts`  — wszystkie wiersze w tabeli postów,
 *  • `users`  — wszyscy użytkownicy (wiersze `profiles`),
 *  • `gallery` — wszystkie zdjęcia w `gallery_items`,
 *  • `activeChallenges` — wyzwania z `challenges.active = true`.
 *
 * Gdy dana tabela nie istnieje (brak migracji), serwer zwraca `0` —
 * panel nie wywala się, tylko pokazuje zero.
 */
export interface AdminOverviewStats {
  banned: number;
  admins: number;
  users: number;
  posts: number;
  gallery: number;
  activeChallenges: number;
}

export interface AdminSearchResult {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
  is_banned: boolean;
}

/** Otwarte zgłoszenia jednego posta (zgrupowane po stronie serwera). */
export interface AdminReportedPost {
  post_id: string;
  caption: string | null;
  author_id: string | null;
  count: number;
  reasons: string[];
  last_at: string;
}

/** Post wyróżniony w pasku „Wybrane" nad feedem. */
export interface AdminCuratedPost {
  id: string;
  caption: string | null;
  curated_at: string;
}

export interface AdminOverview {
  banned: AdminOverviewBanned[];
  stats: AdminOverviewStats;
  search: AdminSearchResult[];
  reports: AdminReportedPost[];
  curated: AdminCuratedPost[];
}

/**
 * Pobiera snapshot panelu admina. `q` (min. 2 znaki) uruchamia też
 * wyszukiwarkę profili — zwraca ją w `search`.
 */
export async function loadAdminOverview(
  q?: string
): Promise<AdminOverview | null> {
  try {
    const url = new URL('/api/admin/overview', window.location.origin);
    if (q && q.trim().length >= 2) url.searchParams.set('q', q.trim());
    const res = await fetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as AdminOverview;
  } catch {
    return null;
  }
}

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

async function postJson(
  url: string,
  body: unknown
): Promise<AdminActionResult> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        ok: false,
        error:
          (data && typeof data.error === 'string' && data.error) ||
          `HTTP ${res.status}`,
      };
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Network error',
    };
  }
}

export interface DecisionInput {
  reason: string;
  ground: 'terms' | 'law';
}

/** Asks the admin for the reason sent to the author. `null` = cancelled. */
export function askDecision(
  t: (key: TranslationKey) => string,
  confirmText: string,
  initial = ''
): DecisionInput | null {
  const reason = window.prompt(`${confirmText}\n\n${t('admin.decisionReason')}`, initial)?.trim();
  if (!reason) return null;
  return { reason: reason.slice(0, 1000), ground: window.confirm(t('admin.decisionLaw')) ? 'law' : 'terms' };
}

export function banUser(
  userId: string,
  decision: DecisionInput
): Promise<AdminActionResult> {
  return postJson('/api/admin/ban', { userId, ...decision });
}

export function unbanUser(userId: string): Promise<AdminActionResult> {
  return postJson('/api/admin/unban', { userId });
}

export function adminDeletePost(
  postId: string,
  decision: DecisionInput
): Promise<AdminActionResult> {
  return postJson('/api/admin/delete-post', { postId, ...decision });
}

export function setPostCurated(
  postId: string,
  curated: boolean
): Promise<AdminActionResult> {
  return postJson('/api/admin/curate', { postId, curated });
}

export function dismissReports(
  postId: string
): Promise<AdminActionResult> {
  return postJson('/api/admin/dismiss-reports', { postId });
}

export function deleteUserPosts(
  userId: string,
  decision: DecisionInput
): Promise<AdminActionResult> {
  return postJson('/api/admin/delete-user-posts', { userId, ...decision });
}

// ─── Rozszerzenia panelu: konta, treści, ogłoszenia, dziennik ───────────────

export type AdminFilter = 'all' | 'admins' | 'banned' | 'mentor' | 'community' | 'new';

export interface AdminUserRow {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
  is_banned: boolean;
  workspace_mode: 'mentor' | 'community' | null;
  created_at: string;
}

export interface AdminUserDetail {
  profile: AdminUserRow & {
    bio: string | null;
    banned_at: string | null;
    banned_reason: string | null;
    streak_count: number | null;
  };
  counts: { posts: number; comments: number; gallery: number; reportsAgainst: number };
  bans: { reason: string | null; created_at: string; lifted_at: string | null }[];
  notes: { id: string; body: string; created_at: string }[];
}

export interface AdminAnnouncement {
  id: string;
  message: string;
  level: 'info' | 'success' | 'warning';
  active: boolean;
  ends_at: string | null;
  created_at: string;
}

export interface AdminLogEntry {
  id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  admin_name: string | null;
  target_name: string | null;
  created_at: string;
}

export interface AdminDay {
  day: string;
  n: number;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export function loadAdminUsers(q: string, filter: AdminFilter, page: number) {
  const u = new URLSearchParams({ filter, page: String(page) });
  if (q.trim().length >= 2) u.set('q', q.trim());
  return getJson<{ users: AdminUserRow[]; total: number; pageSize: number }>(
    `/api/admin/users?${u}`
  );
}

export const loadAdminUserDetail = (id: string) =>
  getJson<AdminUserDetail>(`/api/admin/user-detail?id=${encodeURIComponent(id)}`);

export const loadAdminActivity = () =>
  getJson<{ log: AdminLogEntry[]; logMissing: boolean; signups: AdminDay[]; posts: AdminDay[] }>(
    '/api/admin/activity'
  );

export const loadAdminContent = () =>
  getJson<{
    posts: { id: string; user_id: string; author: string | null; caption: string | null; created_at: string; curated_at: string | null }[];
    comments: { id: string; post_id: string; user_id: string; author: string | null; content: string; created_at: string }[];
  }>('/api/admin/content');

export const loadAdminAnnouncements = () =>
  getJson<{ items: AdminAnnouncement[]; missing: boolean }>('/api/admin/announcements');

export const adminAddNote = (userId: string, body: string) =>
  postJson('/api/admin/notes', { userId, body });
export const adminRemoveNote = (noteId: string) =>
  postJson('/api/admin/notes', { noteId, remove: true });
export const adminDeleteComment = (commentId: string, decision: DecisionInput) =>
  postJson('/api/admin/delete-comment', { commentId, ...decision });
export const adminCreateAnnouncement = (message: string, level: string, hours?: number) =>
  postJson('/api/admin/announcements', { message, level, hours });
export const adminToggleAnnouncement = (id: string, active: boolean) =>
  postJson('/api/admin/announcements', { id, active });
export const adminRemoveAnnouncement = (id: string) =>
  postJson('/api/admin/announcements', { id, remove: true });

export async function loadLegalRequests(): Promise<LegalRequest[] | null> {
  const res = await fetch('/api/admin/legal', { cache: 'no-store' }).catch(() => null);
  if (!res?.ok) return null;
  return ((await res.json()) as { items: LegalRequest[] }).items;
}
export const answerLegalRequest = (id: string, status: 'resolved' | 'dismissed', response: string) =>
  postJson('/api/admin/legal', { id, status, response });
