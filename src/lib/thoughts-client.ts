'use client';

import { translate } from './i18n';
import type { Language } from './i18n/types';

export interface Thought {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  expires_at: string;
}

/** Twardy limit długości myśli (mirror ograniczenia w bazie i w API). */
export const THOUGHT_MAX_LENGTH = 200;

export function thoughtExpiresAt(thought: Thought): number {
  return new Date(thought.expires_at).getTime();
}

export function thoughtExpired(
  thought: Thought | null,
  now: number = Date.now()
): boolean {
  if (!thought) return true;
  return thoughtExpiresAt(thought) <= now;
}

/**
 * „2 h left" / „pozostało 2 h". Współdzielone przez pasek znajomych, kartę na
 * profilu i edytor — dzięki temu countdown jest identyczny w całej aplikacji.
 * `now` jest parametrem, żeby komponenty mogły wymusić przeliczenie tickiem.
 */
export function thoughtRemainingLabel(
  thought: Thought | null,
  language: Language,
  now: number = Date.now()
): string {
  if (!thought) return '';
  const ms = thoughtExpiresAt(thought) - now;
  if (ms <= 0) return translate(language, 'thoughts.expired');

  const minutes = Math.max(1, Math.ceil(ms / 60000));
  const time =
    minutes < 60
      ? translate(language, 'time.min', { n: minutes })
      : translate(language, 'time.hour', { n: Math.round(minutes / 60) });

  return translate(language, 'thoughts.remaining', { time });
}

/**
 * Baza nie ma crona, więc wygasłe wpisy potrafią jeszcze leżeć w tabeli.
 * Normalizujemy odpowiedź API do `null`, żeby UI nie pokazywał „trupów".
 */
function toActiveThought(value: unknown, now = Date.now()): Thought | null {
  if (!value || typeof value !== 'object') return null;
  const thought = value as Thought;
  if (!thought.id || !thought.expires_at || !thought.content) return null;
  return thoughtExpired(thought, now) ? null : thought;
}

export async function loadMyThought(): Promise<Thought | null> {
  try {
    const res = await fetch('/api/thoughts', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return toActiveThought(data?.thought);
  } catch {
    return null;
  }
}

export async function loadThought(userId: string): Promise<Thought | null> {
  if (!userId) return null;
  try {
    const res = await fetch(
      `/api/thoughts?user_id=${encodeURIComponent(userId)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return toActiveThought(data?.thought);
  } catch {
    return null;
  }
}

/** Aktywne myśli wszystkich znajomych (jeden wpis na osobę). */
export async function loadFriendsThoughts(): Promise<Thought[]> {
  try {
    const res = await fetch('/api/thoughts?scope=friends', {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    const rows = Array.isArray(data?.thoughts)
      ? (data.thoughts as unknown[])
      : [];
    return rows
      .map((row) => toActiveThought(row))
      .filter((t): t is Thought => !!t);
  } catch {
    return [];
  }
}

export async function publishThought(content: string): Promise<Thought | null> {
  const trimmed = content.trim();
  if (!trimmed) return null;
  try {
    const res = await fetch('/api/thoughts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: trimmed }),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return toActiveThought(data?.thought);
  } catch {
    return null;
  }
}

export async function removeThought(): Promise<boolean> {
  try {
    const res = await fetch('/api/thoughts', { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}
