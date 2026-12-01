'use client';

import { createClient } from '@/lib/supabase/client';
import { Skill } from '@/lib/types';
import { DEFAULT_SKILLS } from './defaults';
import type { Language } from './i18n/types';
import { translate } from './i18n';

export interface PostAuthor {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface MentorScore {
  label: string;
  value: number;
}

export interface PostRecord {
  id: string;
  user_id: string;
  caption: string | null;
  image_data: string;
  skills_before: Skill[];
  skills_after: Skill[];
  mentor_header: string | null;
  mentor_scores: MentorScore[] | null;
  created_at: string;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  author: PostAuthor;
}

export type FeedSort = 'new' | 'hot' | 'random';

export interface FeedResult {
  posts: PostRecord[];
  error: string | null;
  next_cursor: string | null;
}

export interface PublicProfile {
  id: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  skills: Skill[];
  streak_count: number;
  streak_last_date: string;
  created_at?: string | null;
  /**
   * Stabilny identyfikator konta (migracja 0012). Opcjonalny w typie, bo na
   * starej bazie bez migracji pole nie wraca z `/api/users/[id]` — UI po
   * prostu nie renderuje chipa z ID.
   */
  handle?: string | null;
  // Artistic identity & profile-page customization (migration 0010).
  tagline?: string | null;
  location?: string | null;
  website_url?: string | null;
  instagram_handle?: string | null;
  artstation_handle?: string | null;
  mediums?: string[];
  styles?: string[];
  influences?: string | null;
  open_for_commissions?: boolean;
  profile_accent?: string | null;
  profile_banner_pattern?: string;
  pinned_post_id?: string | null;
  featured_skill_keys?: string[];
}

export interface SkillDelta {
  key: string;
  label: string;
  from: number;
  to: number;
  delta: number;
}

export interface UserSearchResult {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  /**
   * Stabilny identyfikator konta (migracja 0012). Opcjonalny w typie, bo
   * `/api/users/search` zwraca go dopiero po wdrożeniu migracji 0012 i
   * rozszerzeniu endpointu o wyszukiwanie po handle (osobny krok).
   */
  handle?: string | null;
}

function describeError(message: string): string {
  if (
    message.includes('Could not find the table') ||
    message.includes('schema cache')
  ) {
    return (
      'Brak tabeli w bazie Supabase. Uruchom migrację z pliku ' +
      'supabase/migrations/0004_mentor_reviews.pgsql w Supabase → SQL Editor ' +
      '(cała zawartość, jedno Run), potem odśwież stronę. ' +
      'Surowy błąd: ' +
      message
    );
  }
  if (message.includes('permission denied for table posts')) {
    return (
      'Brak uprawnień do tabeli posts. Uruchom migrację ' +
      'supabase/migrations/0008_posts_owner_write.pgsql w Supabase → SQL Editor. ' +
      'Surowy błąd: ' +
      message
    );
  }
  if (message.includes('permission denied for column')) {
    return (
      'Brak uprawnień do kolumny w tabeli posts. Uruchom migrację ' +
      'supabase/migrations/0008_posts_owner_write.pgsql w Supabase → SQL Editor. ' +
      'Surowy błąd: ' +
      message
    );
  }
  if (message.includes('permission denied')) {
    return 'Brak uprawnień w bazie. Surowy błąd: ' + message;
  }
  if (message.includes('new row violates row-level security policy')) {
    return (
      'RLS blokuje zapis. Sprawdź polityki dla tabeli posts. ' +
      'Surowy błąd: ' +
      message
    );
  }
  return message;
}

export function computeDeltas(before: Skill[], after: Skill[]): SkillDelta[] {
  const out: SkillDelta[] = [];
  for (const a of after) {
    const b = before.find((x) => x.key === a.key);
    const from = b?.value ?? 0;
    if (a.value !== from) {
      out.push({
        key: a.key,
        label: a.label,
        from,
        to: a.value,
        delta: a.value - from,
      });
    }
  }
  return out;
}

export function sumDelta(deltas: SkillDelta[]): number {
  return deltas.reduce((acc, d) => acc + d.delta, 0);
}

export function timeAgo(iso: string, language: Language = 'pl'): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return translate(language, 'time.now');
  const m = Math.floor(s / 60);
  if (m < 60) return translate(language, 'time.min', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return translate(language, 'time.hour', { n: h });
  const d = Math.floor(h / 24);
  if (d < 7) return translate(language, 'time.day', { n: d });
  return new Date(iso).toLocaleDateString(
    language === 'pl' ? 'pl-PL' : 'en-US'
  );
}

const MAX_INPUT_SIZE = 20 * 1024 * 1024;

export function fileToResizedDataUrl(
  file: File,
  maxWidth = 1400,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_INPUT_SIZE) {
      reject(new Error('Plik za duży (max 20 MB przed kompresją).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () =>
      reject(reader.error ?? new Error('Nie udało się odczytać pliku'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Nieprawidłowy plik obrazu'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas nie jest wspierany w tej przeglądarce'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function saveGalleryImage(input: {
  name: string;
  dataUrl: string;
}): Promise<{ id: string } | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('gallery_items')
    .insert({
      user_id: user.id,
      name: input.name,
      data_url: input.dataUrl,
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('[gallery] saveGalleryImage error:', error?.message);
    return null;
  }
  return { id: data.id as string };
}

export async function updateGalleryReview(input: {
  id: string;
  header: string;
  scores: MentorScore[];
}): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('gallery_items')
    .update({
      mentor_header: input.header || null,
      mentor_scores: input.scores.length > 0 ? input.scores : null,
    })
    .eq('id', input.id);
  if (error) {
    console.error('[gallery] updateGalleryReview error:', error.message);
  }
}

export async function loadFeed(
  sort: FeedSort = 'hot',
  limit = 40,
  cursor: string | null = null
): Promise<FeedResult> {
  try {
    const params = new URLSearchParams({
      sort,
      limit: String(limit),
    });
    if (cursor) {
      if (sort === 'new') {
        // Cursor paginacji chronologicznej = ISO timestamp ostatniego posta.
        params.set('before', cursor);
      } else if (sort === 'hot') {
        // Cursor paginacji rankingu = kolejny offset.
        params.set('offset', cursor);
      }
    }

    const res = await fetch(`/api/posts?${params.toString()}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const raw =
        typeof data?.error === 'string'
          ? data.error
          : `HTTP ${res.status} ${res.statusText}`;
      return { posts: [], error: describeError(raw), next_cursor: null };
    }
    const data = await res.json();
    return {
      posts: (data.posts ?? []) as PostRecord[],
      error: null,
      next_cursor:
        typeof data?.next_cursor === 'string' ? data.next_cursor : null,
    };
  } catch (e) {
    return {
      posts: [],
      error: e instanceof Error ? e.message : 'Błąd sieci',
      next_cursor: null,
    };
  }
}

export async function loadPost(id: string): Promise<PostRecord | null> {
  try {
    const res = await fetch(`/api/posts/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return (data.post ?? null) as PostRecord | null;
  } catch {
    return null;
  }
}

export async function loadMyLastPost(): Promise<PostRecord | null> {
  try {
    const res = await fetch('/api/posts?mine=1&limit=1');
    if (!res.ok) return null;
    const data = await res.json();
    return (data.posts?.[0] ?? null) as PostRecord | null;
  } catch {
    return null;
  }
}

export async function loadMyPosts(): Promise<PostRecord[]> {
  try {
    const res = await fetch('/api/posts?mine=1&limit=100');
    if (!res.ok) return [];
    const data = await res.json();
    return (data.posts ?? []) as PostRecord[];
  } catch {
    return [];
  }
}

export async function updatePostCaption(
  id: string,
  caption: string
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nie jesteś zalogowany.');

  const trimmed = caption.trim();
  const { data, error } = await supabase
    .from('posts')
    .update({ caption: trimmed ? trimmed : null })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');

  if (error) throw new Error(describeError(error.message));
  if (!data || data.length === 0) {
    throw new Error(
      'Nie zapisano zmian — baza odrzuciła update (0 wierszy). ' +
        'Uruchom migrację supabase/migrations/0008_posts_owner_write.pgsql ' +
        'i odśwież stronę.'
    );
  }
}

export async function deletePost(id: string): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nie jesteś zalogowany.');

  const { data, error } = await supabase
    .from('posts')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id');

  if (error) throw new Error(describeError(error.message));
  if (!data || data.length === 0) {
    throw new Error(
      'Nie usunięto posta — baza odrzuciła delete (0 wierszy). ' +
        'Uruchom migrację supabase/migrations/0008_posts_owner_write.pgsql ' +
        'i odśwież stronę.'
    );
  }
}

export async function getLastPostSkills(): Promise<Skill[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return DEFAULT_SKILLS;

  const { data } = await supabase
    .from('posts')
    .select('skills_after')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return DEFAULT_SKILLS;
  const skills = data.skills_after as Skill[] | null;
  return Array.isArray(skills) && skills.length ? skills : DEFAULT_SKILLS;
}

export async function createPost(input: {
  caption: string;
  imageDataUrl: string;
  mentorHeader: string | null;
  mentorScores: MentorScore[] | null;
  skillsBefore: Skill[];
  skillsAfter: Skill[];
}): Promise<PostRecord> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nie jesteś zalogowany.');

  const { data, error } = await supabase
    .from('posts')
    .insert({
      user_id: user.id,
      caption: input.caption || null,
      image_data: input.imageDataUrl,
      skills_before: input.skillsBefore,
      skills_after: input.skillsAfter,
      mentor_header: input.mentorHeader,
      mentor_scores: input.mentorScores,
    })
    .select(
      'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at'
    )
    .single();

  if (error) throw new Error(describeError(error.message));
  if (!data) throw new Error('Nie udało się dodać posta.');

  return {
    ...data,
    skills_before: (data.skills_before as Skill[]) ?? [],
    skills_after: (data.skills_after as Skill[]) ?? [],
    mentor_scores: (data.mentor_scores as MentorScore[] | null) ?? null,
    like_count: 0,
    comment_count: 0,
    liked_by_me: false,
    author: { id: user.id, display_name: null, avatar_url: null },
  } as PostRecord;
}

export async function searchUsers(q: string): Promise<UserSearchResult[]> {
  if (!q.trim()) return [];
  try {
    const res = await fetch(
      `/api/users/search?q=${encodeURIComponent(q.trim())}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? []) as UserSearchResult[];
  } catch {
    return [];
  }
}

/**
 * Zwraca stabilny identyfikator zalogowanego konta (migracja 0012). Czytamy
 * go bezpośrednio klientem Supabase (RLS „select own") — bez nowego
 * endpointu API, bez zależności od `/api/users/[id]`. Jeśli migracja nie
 * została jeszcze uruchomiona, zapytanie zwróci błąd i zwracamy `null` — UI
 * po prostu nie pokaże chipa z ID (żadnego crasha, żadnego wyjątku w
 * konsoli poza standardowym logiem PostgREST).
 */
export async function loadMyHandle(): Promise<string | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('handle')
      .eq('id', user.id)
      .maybeSingle();

    if (error || !data) return null;
    return (data.handle as string | null | undefined) ?? null;
  } catch {
    return null;
  }
}

/**
 * Public profile: fetches `{ profile }` from `/api/users/[id]` and posts via
 * the existing posts endpoint. The two are decoupled so the profile endpoint
 * only has to return the profile record (with the artistic fields from
 * migration 0010), while post enrichment (likes, comments, authors) stays
 * where it already lives — `/api/posts`.
 */
export async function fetchPublicProfile(id: string): Promise<{
  profile: PublicProfile;
  posts: PostRecord[];
} | null> {
  try {
    const [profileRes, postsRes] = await Promise.all([
      fetch(`/api/users/${encodeURIComponent(id)}`),
      fetch(
        `/api/posts?user_id=${encodeURIComponent(id)}&limit=100&sort=new`
      ),
    ]);
    if (!profileRes.ok) return null;
    const profileData = await profileRes.json().catch(() => ({}));
    const profile = (profileData?.profile ?? null) as PublicProfile | null;
    if (!profile) return null;

    const postsData = await postsRes.json().catch(() => ({ posts: [] }));
    const posts = (postsData?.posts ?? []) as PostRecord[];

    return { profile, posts };
  } catch {
    return null;
  }
}
