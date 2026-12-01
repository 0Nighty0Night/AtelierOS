'use client';

import { createClient } from '@/lib/supabase/client';
import type { Skill } from '@/lib/types';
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
  skills_before?: Skill[] | null;
  skills_after?: Skill[] | null;
}

export interface SkillDelta {
  key: string;
  from: number;
  to: number;
  delta: number;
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

/**
 * Kształt wiersza `posts`, zanim dojdą pola wyliczane po stronie klienta
 * (`like_count`, `comment_count`, `liked_by_me`, `author`). Serializowany
 * dosłownie z tabeli — żadnych joinów w `select`.
 */
interface RawPost {
  id: string;
  user_id: string;
  caption: string | null;
  image_data: string;
  created_at: string;
  mentor_header: string | null;
  mentor_scores: MentorScore[] | null;
  skills_before?: Skill[] | null;
  skills_after?: Skill[] | null;
}

/** Pola `posts` potrzebne w każdym widoku (feed / profil / stats). */
const POST_FIELDS =
  'id, user_id, caption, image_data, created_at, ' +
  'mentor_header, mentor_scores, skills_before, skills_after';

// === Utilities ===

/**
 * Zwraca ludzki opis „kiedy to było". Odpowiedniki w słowniku:
 * `time.now` / `time.min` / `time.hour` / `time.day`.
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
 * data URL (do zapisu bezpośrednio w kolumnie `image_data` / `data_url`).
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

// === Post enrichment ===

/**
 * Uzupełnia surowe wiersze `posts` o autora (z `profiles`) oraz liczniki
 * polubień / komentarzy (z `post_likes` / `post_comments`). Wszystkie
 * pobrania są opcjonalne — jeśli konkretna tabela nie istnieje, liczniki
 * zostają na 0, a strona i tak się wyrenderuje.
 */
async function enrichPosts(
  supabase: ReturnType<typeof createClient>,
  myId: string | null,
  raw: RawPost[]
): Promise<PostRecord[]> {
  if (raw.length === 0) return [];

  const userIds = Array.from(
    new Set(raw.map((p) => p.user_id).filter(Boolean))
  );
  const postIds = raw.map((p) => p.id);

  const authorMap = new Map<string, PostAuthor>();
  if (userIds.length > 0) {
    const { data } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', userIds);
    ((data ?? []) as PostAuthor[]).forEach((p) => authorMap.set(p.id, p));
  }

  const likeMap = new Map<string, number>();
  const likedByMe = new Set<string>();
  try {
    const { data } = await supabase
      .from('post_likes')
      .select('post_id, user_id')
      .in('post_id', postIds);
    (data ?? []).forEach((row: { post_id: string; user_id: string }) => {
      likeMap.set(row.post_id, (likeMap.get(row.post_id) ?? 0) + 1);
      if (myId && row.user_id === myId) likedByMe.add(row.post_id);
    });
  } catch {
    // Brak tabeli `post_likes`: liczniki na 0, brak polubień.
  }

  const commentMap = new Map<string, number>();
  try {
    const { data } = await supabase
      .from('post_comments')
      .select('post_id')
      .in('post_id', postIds);
    (data ?? []).forEach((row: { post_id: string }) => {
      commentMap.set(row.post_id, (commentMap.get(row.post_id) ?? 0) + 1);
    });
  } catch {
    // Brak tabeli `post_comments`: liczniki na 0.
  }

  return raw.map((p) => ({
    ...p,
    like_count: likeMap.get(p.id) ?? 0,
    comment_count: commentMap.get(p.id) ?? 0,
    liked_by_me: likedByMe.has(p.id),
    author:
      authorMap.get(p.user_id) ?? {
        id: p.user_id,
        display_name: null,
        avatar_url: null,
      },
  }));
}

async function loadFeedRows(
  supabase: ReturnType<typeof createClient>,
  sort: FeedSort,
  limit: number,
  cursor: string | null
): Promise<{ rows: RawPost[]; error: string | null }> {
  // `hot` i `random` pobierają szerszy zbiór i sortują/taszują lokalnie —
  // na 40-elementowej stronie koszt jest akceptowalny, a daje stabilny wynik
  // bez denormalizowanych kolumn rankingu.
  const fetchLimit =
    sort === 'new'
      ? limit
      : Math.min(Math.max(limit * 3, 60), 240);

  let query = supabase
    .from('posts')
    .select(POST_FIELDS)
    .order('created_at', { ascending: false })
    .limit(fetchLimit);

  if (sort === 'new' && cursor) {
    query = query.lt('created_at', cursor);
  }

  const first = await query;

  if (!first.error) {
    return { rows: (first.data ?? []) as RawPost[], error: null };
  }

  // Fallback: bardzo stare schematy bez `skills_before` / `skills_after`.
  if (/skills_before|skills_after|mentor_/i.test(first.error.message)) {
    const fallback = await supabase
      .from('posts')
      .select('id, user_id, caption, image_data, created_at')
      .order('created_at', { ascending: false })
      .limit(fetchLimit);
    if (!fallback.error) {
      return {
        rows: (fallback.data ?? []) as RawPost[],
        error: null,
      };
    }
    return { rows: [], error: fallback.error.message };
  }

  return { rows: [], error: first.error.message };
}

// === Feed ===

/**
 * Pobiera stronę feedu. `new` ma kursor (kolejne `created_at`),
 * `hot` i `random` są jednostronicowe — brak `next_cursor`.
 */
export async function loadFeed(
  sort: FeedSort,
  limit: number,
  cursor: string | null
): Promise<FeedResult> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { rows, error } = await loadFeedRows(
      supabase,
      sort,
      limit,
      cursor
    );
    if (error) {
      return { posts: [], next_cursor: null, error };
    }

    let posts = await enrichPosts(supabase, user?.id ?? null, rows);

    if (sort === 'hot') {
      // Ranga „hot": komentarze ważą 2× (mocniejszy sygnał dyskusji niż lajk).
      posts = posts
        .slice()
        .sort(
          (a, b) =>
            b.like_count +
            b.comment_count * 2 -
            (a.like_count + a.comment_count * 2)
        )
        .slice(0, limit);
    } else if (sort === 'random') {
      posts = posts
        .slice()
        .sort(() => Math.random() - 0.5)
        .slice(0, limit);
    }

    const nextCursor =
      sort === 'new' && posts.length === limit
        ? posts[posts.length - 1].created_at
        : null;

    return { posts, next_cursor: nextCursor, error: null };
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
 * tablicę przy błędzie — wyszukiwarka pokaże „brak wyników", nie wywalając UI.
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
 * Posty zalogowanego użytkownika. Bezpośredni `select` z `posts`
 * (od najnowszych) + te same wzbogacenia co feed.
 */
export async function loadMyPosts(): Promise<PostRecord[]> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const first = await supabase
      .from('posts')
      .select(POST_FIELDS)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!first.error) {
      return enrichPosts(supabase, user.id, (first.data ?? []) as RawPost[]);
    }

    // Fallback dla bardzo starych schematów.
    if (/skills_before|skills_after|mentor_/i.test(first.error.message)) {
      const fallback = await supabase
        .from('posts')
        .select('id, user_id, caption, image_data, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (fallback.error || !fallback.data) return [];
      return enrichPosts(supabase, user.id, fallback.data as RawPost[]);
    }

    return [];
  } catch {
    return [];
  }
}

/**
 * Ostatni opublikowany post zalogowanego użytkownika. Reużywa `loadMyPosts()`;
 * `null` przy braku postów / błędzie / offline.
 */
export async function loadMyLastPost(): Promise<PostRecord | null> {
  const posts = await loadMyPosts();
  return posts[0] ?? null;
}

/**
 * Porównuje dwa snapshoty umiejętności i zwraca niezerowe różnice.
 */
export function computeDeltas(
  before: Skill[] | null | undefined,
  after: Skill[] | null | undefined
): SkillDelta[] {
  if (!Array.isArray(before) || !Array.isArray(after)) return [];
  const prevMap = new Map<string, number>();
  for (const s of before) {
    if (!s || typeof s.key !== 'string' || typeof s.value !== 'number') {
      continue;
    }
    prevMap.set(s.key, s.value);
  }
  const items: SkillDelta[] = [];
  for (const s of after) {
    if (!s || typeof s.key !== 'string' || typeof s.value !== 'number') {
      continue;
    }
    const from = prevMap.get(s.key);
    if (from === undefined) continue;
    const delta = s.value - from;
    if (delta === 0) continue;
    items.push({ key: s.key, from, to: s.value, delta });
  }
  return items;
}

/**
 * Aktualizuje opis (caption) posta. RLS na `posts` pilnuje, że wolno
 * modyfikować tylko własny wiersz. Pusta wartość czyści opis do `NULL`.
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

// === Gallery (chat → galeria) ===

/**
 * Zapisuje zdjęcie do `gallery_items` i zwraca jego ID — bezpośredni INSERT,
 * bo wiersz jest od razu własnością zalogowanego użytkownika (RLS pilnuje
 * `auth.uid() = user_id`). Służy do tego, żeby po odpowiedzi mentora móc
 * dopiąć opinię do konkretnego zdjęcia przez `updateGalleryReview`.
 *
 * `name` i `dataUrl` są wymagane przez schemat (NOT NULL). `dataUrl` to
 * wynik `fileToResizedDataUrl` — JPEG w formie `data:image/jpeg;base64,…`.
 */
export async function saveGalleryImage(
  name: string,
  dataUrl: string
): Promise<string | null> {
  if (!name || !dataUrl) return null;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase
      .from('gallery_items')
      .insert({ user_id: user.id, name, data_url: dataUrl })
      .select('id')
      .single();
    if (error || !data) return null;
    return (data as { id: string }).id;
  } catch {
    return null;
  }
}

/**
 * Dopina opinię mentora do wcześniej zapisanego zdjęcia w galerii. Wołane
 * po `saveGalleryImage`, gdy mentor już odpowiedział. `mentor_header` to
 * jednozdaniowe podsumowanie, `mentor_scores` to wynik 1/10 w 6 kategoriach.
 *
 * RLS na `gallery_items` (`auth.uid() = user_id`) uniemożliwi edycję cudzych
 * zdjęć — dlatego brak filtra po `user_id` w zapytaniu jest bezpieczny.
 */
export async function updateGalleryReview(
  galleryItemId: string,
  header: string | null,
  scores: MentorScore[] | null
): Promise<boolean> {
  if (!galleryItemId) return false;
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from('gallery_items')
      .update({
        mentor_header: header,
        mentor_scores: scores,
      })
      .eq('id', galleryItemId);
    return !error;
  } catch {
    return false;
  }
}
