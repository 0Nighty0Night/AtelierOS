'use client';

import { createClient } from '@/lib/supabase/client';
import type { Language } from '@/lib/i18n/types';

// === Types ===

export type FeedSort = 'new' | 'hot' | 'random';

export interface MentorScore {
  label: string;
  value: number;
}

export interface PostAuthor {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin?: boolean;
  is_banned?: boolean;
}

export interface PostRecord {
  id: string;
  user_id: string;
  caption: string | null;
  image_data: string;
  created_at: string;
  mentor_header: string | null;
  mentor_scores: MentorScore[] | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  author: PostAuthor;
}

export interface UserSearchResult {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  handle: string | null;
}

export interface FeedResult {
  posts: PostRecord[];
  next_cursor: string | null;
  error: string | null;
}

// === Utilities ===

/**
 * Zwraca ludzki opis „kiedy to było". Odpowiedniki w słowniku:
 * `time.now` / `time.min` / `time.hour` / `time.day`. `en` i `pl` mają
 * identyczne formaty `{n} min` — różni się tylko `time.now`.
 */
export function timeAgo(iso: string, language: Language): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return language === 'pl' ? 'teraz' : 'now';
  const diff = Math.max(0, Date.now() - t);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return language === 'pl' ? 'teraz' : 'now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} h`;
  const d = Math.floor(hr / 24);
  return `${d} d`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('FileReader returned a non-string result.'));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error('FileReader failed.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the image.'));
    img.src = src;
  });
}

/**
 * Skaluje obraz do `maxDim` po dłuższym boku i zwraca JPEG w formie
 * data URL (do zapisu bezpośrednio w kolumnie `image_data` / `avatar_url`).
 */
export async function fileToResizedDataUrl(
  file: File,
  maxDim = 1600,
  quality = 0.85
): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('fileToResizedDataUrl requires a browser environment.');
  }
  const source = await readFileAsDataUrl(file);
  const img = await loadImage(source);
  const longest = Math.max(img.width, img.height);
  const scale = longest > maxDim ? maxDim / longest : 1;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

// === Feed ===

/**
 * Pobiera stronę feedu. Sortowanie (`new` / `hot` / `random`) oraz
 * paginację kursorową realizuje serwer — stąd `next_cursor` w odpowiedzi
 * i brak lokalnego `ORDER BY`. `random` jest jednorazowy (bez cursora).
 */
export async function loadFeed(
  sort: FeedSort,
  limit: number,
  cursor: string | null
): Promise<FeedResult> {
  try {
    const params = new URLSearchParams({ sort, limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    const res = await fetch(`/api/posts/feed?${params.toString()}`);
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        posts: [],
        next_cursor: null,
        error: text || `HTTP ${res.status}`,
      };
    }
    const data = await res.json().catch(() => ({}));
    return {
      posts: Array.isArray(data?.posts)
        ? (data.posts as PostRecord[])
        : [],
      next_cursor:
        typeof data?.next_cursor === 'string' ? data.next_cursor : null,
      error: null,
    };
  } catch (e) {
    return {
      posts: [],
      next_cursor: null,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/**
 * Własne ID konta (migracja 0013). Brak sesji / brak migracji / offline
 * → `null`; chip z ID po prostu się nie renderuje.
 */
export async function loadMyHandle(): Promise<string | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await supabase
      .from('profiles')
      .select('handle')
      .eq('id', user.id)
      .maybeSingle();
    const h = (data as { handle?: string | null } | null)?.handle;
    return typeof h === 'string' && h.length > 0 ? h : null;
  } catch {
    return null;
  }
}

/**
 * Wyszukiwanie artystów po nazwie lub ID (min. 2 znaki). Zwraca pustą
 * tablicę przy błędzie — wyszukiwarka ma pokazać „brak wyników", a nie
 * wywalać UI.
 */
export async function searchUsers(
  query: string
): Promise<UserSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const res = await fetch(
      `/api/profiles/search?q=${encodeURIComponent(q)}`
    );
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data?.results)
      ? (data.results as UserSearchResult[])
      : [];
  } catch {
    return [];
  }
}

/**
 * Usuwa post należący do zalogowanego użytkownika. RLS na `posts` pilnuje,
 * że wolno usunąć tylko własny wiersz; w razie błędu rzuca — `PostCard`
 * opakowuje to w `try/catch` i wtedy nie woła `onDeleted`.
 */
export async function deletePost(postId: string): Promise<void> {
  if (!postId) return;
  const supabase = createClient();
  const { error } = await supabase.from('posts').delete().eq('id', postId);
  if (error) throw new Error(error.message);
}

/**
 * Posty zalogowanego użytkownika (widok `/profile`). Zakłada ten sam
 * kształt odpowiedzi co `/api/posts/feed`: `{ posts: PostRecord[] }`.
 * Sortowanie od najnowszych i paginacja po stronie serwera.
 *
 * Endpoint `/api/posts/mine` to założenie — w projekcie istnieją
 * potwierdzone trasy `/api/posts/feed`, `/api/posts/[id]/like`
 * i `/api/posts/[id]/comments`. Jeśli u Ciebie lista własnych postów
 * idzie inną trasą (np. `/api/posts?user_id=…` albo `/api/posts/list`),
 * podmień URL poniżej. Zwraca pustą tablicę przy błędzie — panel postów
 * na profilu pokaże wtedy stan „brak postów", bez wywalania strony.
 */
export async function loadMyPosts(): Promise<PostRecord[]> {
  try {
    const res = await fetch('/api/posts/mine');
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data?.posts)
      ? (data.posts as PostRecord[])
      : [];
  } catch {
    return [];
  }
}

/**
 * Aktualizuje opis (caption) posta. RLS na `posts` pilnuje, że wolno
 * modyfikować tylko własny wiersz — stąd brak filtra po `user_id`
 * w zapytaniu. Pusta wartość (lub same białe znaki) czyści opis do `NULL`.
 *
 * Rzuca wyjątkiem przy błędzie — `profile/page.tsx` oczekuje komunikatu
 * w `catch`, tak jak przy `deletePost`.
 */
export async function updatePostCaption(
  postId: string,
  caption: string | null
): Promise<void> {
  if (!postId) return;
  const supabase = createClient();
  const trimmed = (caption ?? '').trim();
  const { error } = await supabase
    .from('posts')
    .update({ caption: trimmed || null })
    .eq('id', postId);
  if (error) throw new Error(error.message);
}
