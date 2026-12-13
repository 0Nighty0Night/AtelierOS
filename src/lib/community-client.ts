'use client';

import {
  ReactionState,
  emptyReactions,
  groupReactions,
} from '@/lib/reactions';
import { createClient } from '@/lib/supabase/client';
import { followingIdFilter } from '@/lib/follows';
import type { Skill } from '@/lib/types';
import type { Language } from '@/lib/i18n/types';

// === Types ===

/**
 * Tryb sortowania feedu. `'following'` (backlog #11) pokazuje wyłącznie
 * prace obserwowanych artystów — wymaga zalogowania; przy braku
 * obserwacji zwraca pusty wynik *bez* błędu, żeby UI mógł pokazać
 * osobny stan „nie obserwujesz jeszcze nikogo”.
 */
export type FeedSort = 'new' | 'hot' | 'random' | 'following';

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
  /** Ustawione, gdy admin podbił post do „Wybranych” (0029_curated.sql). */
  curated_at?: string | null;
  /** Post Community = praca do oceny w krytyce (0037). */
  community_work_id?: string | null;
  /** Pieczątki ✦ ❦ ✍ (backlog #12). Brak = liczniki zerowe. */
  reactions?: ReactionState;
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

/**
 * Publiczny profil artysty (`/u/[id]`, `ProfileIdentity`). Suma pól z
 * `public.profiles`, które mogą się pojawić po wszystkich migracjach
 * (`0001` → `0017`). Pola spoza aktywnych migracji zostają `null` / puste.
 *
 * `is_admin` / `is_banned` są opcjonalne — na bazach, gdzie migracja
 * `0016_admin.sql` nie została uruchomiona, `PROFILE_FIELDS_FULL` wywali
 * się na brakującej kolumnie i `fetchPublicProfile` zejdzie do fallbacku
 * `PROFILE_FIELDS_BASIC` (który tych pól nie ma). Konsument dostaje wtedy
 * `false` i po prostu nie renderuje odznak.
 */
export interface PublicProfile {
  id: string;
  display_name: string | null;
  handle: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  tagline: string | null;
  location: string | null;
  website_url: string | null;
  instagram_handle: string | null;
  artstation_handle: string | null;
  mediums: string[];
  styles: string[];
  featured_skill_keys: string[];
  influences: string | null;
  open_for_commissions: boolean;
  profile_accent: string | null;
  profile_banner_pattern: string;
  pinned_post_id: string | null;
  skills: Skill[];
  streak_count: number;
  streak_last_date: string;
  created_at: string;
  is_admin?: boolean;
  is_banned?: boolean;
}

/**
 * Wynik `fetchPublicProfile` — profil artysty + jego opublikowane prace.
 * `/u/[id]/page.tsx` używa `posts` do sekcji „Prace", dla pinned posta
 * i licznika. Oba pola pochodzą z jednego wywołania, bo strona potrzebuje
 * ich jednocześnie (dwa osobne zapytania → dwa stany „loading").
 */
export interface PublicProfileBundle {
  profile: PublicProfile;
  posts: PostRecord[];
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
  curated_at?: string | null;
  /** Post Community = praca do oceny w krytyce (0037). */
  community_work_id?: string | null;
}

/** Pola `posts` potrzebne w każdym widoku (feed / profil / stats). */
const POST_FIELDS =
  'id, user_id, caption, image_data, created_at, ' +
  'mentor_header, mentor_scores, skills_before, skills_after, curated_at, community_work_id';

/**
 * Pełny `select` profilu publicznego. Jeśli któraś migracja nie została
 * uruchomiona, `fetchPublicProfile` schodzi do węższego zapytania —
 * dzięki temu strona artysty nie wywala się na brakującej kolumnie.
 *
 * `is_admin` / `is_banned` są dołączone, bo `ProfileIdentity` renderuje
 * przy nich odznaki. Bez nich `data.is_admin === true` byłoby zawsze
 * `false` — kolumna nie wróciłaby z PostgREST, a `undefined === true`
 * daje `false`. Na starych bazach (bez `0016_admin.sql`) ten `select`
 * się wywali i zadziała fallback `PROFILE_FIELDS_BASIC` (bez odznak).
 */
const PROFILE_FIELDS_FULL =
  'id, display_name, handle, bio, avatar_url, banner_url, tagline, ' +
  'location, website_url, instagram_handle, artstation_handle, ' +
  'mediums, styles, featured_skill_keys, influences, ' +
  'open_for_commissions, profile_accent, profile_banner_pattern, ' +
  'pinned_post_id, skills, streak_count, streak_last_date, created_at, ' +
  'is_admin, is_banned';

const PROFILE_FIELDS_BASIC =
  'id, display_name, bio, avatar_url, banner_url, skills, ' +
  'streak_count, streak_last_date, created_at';

// === Utilities ===

/**
 * Zwraca ludzki opis „kiedy to było”. Odpowiedniki w słowniku:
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

/**
 * Normalizuje wynik `select` z Supabase do rekordu (albo `null`).
 *
 * Bez wygenerowanych typów bazy (`database.types.ts`) i przy `select`
 * zbudowanym z dynamicznego stringa Supabase nie potrafi wywnioskować
 * kształtu wiersza i zwraca `data` jako `GenericStringError`
 * (`{ error: true } & String`). Rzutowanie takiego typu wprost
 * (`as Record<string, unknown>`) kończy się błędem TS2352 przy
 * `next build`, więc przechodzimy przez `unknown` pod guardem na obiekt.
 */
function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

/**
 * Escape'uje wildcardy `%` i `_` (oraz sam `\`), żeby tekst wpisany przez
 * użytkownika nie stał się wzorcem LIKE. `\%` trafia do PostgREST jako
 * literał, Postgres interpretuje jako escaped wildcard.
 */
function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, (c) => '\\' + c);
}

/** Ścisły UUID (8-4-4-4-12). Wystarcza do rozpoznania „user wkleił UUID”. */
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  let reactionMap = new Map<string, ReactionState>();
  try {
    const { data } = await supabase
      .from('post_reactions')
      .select('post_id, user_id, kind')
      .in('post_id', postIds);
    reactionMap = groupReactions(data ?? [], myId);
  } catch {
    // Brak tabeli `post_reactions` (przed 0033): pieczątki na zero.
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
    reactions: reactionMap.get(p.id) ?? emptyReactions(),
    author:
      authorMap.get(p.user_id) ?? {
        id: p.user_id,
        display_name: null,
        avatar_url: null,
      },
  }));
}

/**
 * Pobiera posty wskazanego użytkownika (od najnowszych) i wzbogaca je
 * o autora / liczniki. Wspólny helper dla `loadMyPosts` (widok `/profile`)
 * i `fetchPublicProfile` (widok `/u/[id]`). Fallback na starszy schemat
 * bez `skills_before` / `skills_after` / kolumn `mentor_*` — po prostu
 * mniej danych, ale strona się renderuje.
 */
async function loadPostsByUser(
  supabase: ReturnType<typeof createClient>,
  targetUserId: string,
  viewerId: string | null
): Promise<PostRecord[]> {
  const first = await supabase
    .from('posts')
    .select(POST_FIELDS)
    .eq('user_id', targetUserId)
    .order('created_at', { ascending: false });

  if (!first.error) {
    return enrichPosts(
      supabase,
      viewerId,
      (first.data ?? []) as unknown as RawPost[]
    );
  }

  if (/skills_before|skills_after|mentor_/i.test(first.error.message)) {
    const fallback = await supabase
      .from('posts')
      .select('id, user_id, caption, image_data, created_at')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false });
    if (fallback.error || !fallback.data) return [];
    return enrichPosts(
      supabase,
      viewerId,
      fallback.data as unknown as RawPost[]
    );
  }

  return [];
}

/**
 * Pobiera surowe wiersze `posts` dla feedu.
 *
 * `'new'` i `'following'` idą stronicowo po `created_at` (`limit` = strona,
 * kursor = ostatni `created_at`). `'hot'` i `'random'` ciągną szerszy
 * zbiór i sortują/taszują lokalnie — na 40-elementowej stronie koszt jest
 * akceptowalny, a daje stabilny wynik bez denormalizowanych kolumn.
 *
 * `followingIds` jest używane wyłącznie przy `sort === 'following'`.
 * Pusty `null` / `[]` zwraca pusty wynik *bez* błędu — to nie awaria,
 * tylko brak obserwacji po stronie użytkownika (UI pokaże osobny stan).
 */
async function loadFeedRows(
  supabase: ReturnType<typeof createClient>,
  sort: FeedSort,
  limit: number,
  cursor: string | null,
  followingIds: string[] | null = null
): Promise<{ rows: RawPost[]; error: string | null }> {
  const fetchLimit =
    sort === 'new' || sort === 'following'
      ? limit
      : Math.min(Math.max(limit * 3, 60), 240);

  let query = supabase
    .from('posts')
    .select(POST_FIELDS)
    .order('created_at', { ascending: false })
    .limit(fetchLimit);

  if ((sort === 'new' || sort === 'following') && cursor) {
    query = query.lt('created_at', cursor);
  }

  if (sort === 'following') {
    if (!followingIds || followingIds.length === 0) {
      return { rows: [], error: null };
    }
    query = query.in('user_id', followingIds);
  }

  const first = await query;

  if (!first.error) {
    return {
      rows: (first.data ?? []) as unknown as RawPost[],
      error: null,
    };
  }

  // Fallback: bardzo stare schematy bez `skills_before` / `skills_after`.
  // W trybie `following` MUSIMY zachować filtr po `user_id`, inaczej
  // fallback wpuściłby do feedu „Obserwowani” prace obcych autorów.
  if (/skills_before|skills_after|mentor_/i.test(first.error.message)) {
    let fallback = supabase
      .from('posts')
      .select('id, user_id, caption, image_data, created_at')
      .order('created_at', { ascending: false })
      .limit(fetchLimit);
    if (sort === 'following' && followingIds && followingIds.length > 0) {
      fallback = fallback.in('user_id', followingIds);
    }
    if ((sort === 'new' || sort === 'following') && cursor) {
      fallback = fallback.lt('created_at', cursor);
    }
    const result = await fallback;
    if (!result.error) {
      return {
        rows: (result.data ?? []) as unknown as RawPost[],
        error: null,
      };
    }
    return { rows: [], error: result.error.message };
  }

  return { rows: [], error: first.error.message };
}

// === Feed ===

/**
 * Pobiera stronę feedu.
 *
 *  - `'new'` / `'following'` — kursor po `created_at`,
 *  - `'hot'` / `'random'` — jednostronicowe (kursor = `null`).
 *
 * Przy `sort === 'following'`:
 *   • brak sesji → pusty wynik bez błędu (patrz guard w UI — tryb
 *     „Obserwowani” pokazujemy tylko zalogowanym, więc to sytuacja
 *     defensywna),
 *   • brak tabeli `follows` (migracja 0022 nieuruchomiona) → też pusty
 *     wynik, żeby strona nie wywalała się na starej bazie,
 *   • pusta lista obserwacji → pusty wynik (bez `in ()` do PostgREST,
 *     bo to błąd składni).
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

    let followingIds: string[] | null = null;

    if (sort === 'following') {
      if (!user) {
        return { posts: [], next_cursor: null, error: null };
      }

      const { data, error } = await supabase
        .from('follows')
        .select('followee_id')
        .eq('follower_id', user.id);

      if (error) {
        // 42P01 = undefined_table (Postgres). Brak migracji 0022 →
        // traktujemy jak „nie obserwuję nikogo”, a nie jak błąd.
        if (error.code === '42P01' || /follows/i.test(error.message)) {
          return { posts: [], next_cursor: null, error: null };
        }
        return { posts: [], next_cursor: null, error: error.message };
      }

      const rows = (data ?? []) as { followee_id: string }[];
      followingIds = followingIdFilter(rows.map((r) => r.followee_id));
      if (!followingIds) {
        return { posts: [], next_cursor: null, error: null };
      }
    }

    const { rows, error } = await loadFeedRows(
      supabase,
      sort,
      limit,
      cursor,
      followingIds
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
      (sort === 'new' || sort === 'following') && posts.length === limit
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
 * Własne ID konta (migracja 0012). Brak sesji / brak migracji / offline
 * → `null`; chip z ID po prostu się nie renderuje.
 */
/**
 * Posty podbite przez redakcję (pasek „Wybrane” nad feedem), od najświeżej
 * podbitych. Błąd = pusta lista: pasek to dodatek, feed ma działać bez niego.
 */
export async function loadCuratedPosts(limit = 6): Promise<PostRecord[]> {
  try {
    const supabase = createClient();
    const [{ data: auth }, { data, error }] = await Promise.all([
      supabase.auth.getUser(),
      supabase
        .from('posts')
        .select(POST_FIELDS)
        .not('curated_at', 'is', null)
        .order('curated_at', { ascending: false })
        .limit(limit),
    ]);
    if (error || !data) return [];
    return enrichPosts(
      supabase,
      auth.user?.id ?? null,
      data as unknown as RawPost[]
    );
  } catch {
    return [];
  }
}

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
 * Wyszukiwanie artystów po nazwie, handle albo ID (min. 2 znaki).
 *
 * KILKA ŚCIEŻEK — CZEMU
 * ---------------------
 * Wcześniejsza wersja wołała wyłącznie `/api/profiles/search`. Ten endpoint
 * nie istnieje w repo, więc `fetch` dostawał 404, `!res.ok` ucinało wynik
 * i funkcja zwracała `[]` — wyszukiwarka pokazywała „brak wyników” także
 * dla istniejących osób. Od `0017_profiles_public_read.sql` każdy
 * zalogowany ma prawo czytać wszystkie profile, więc endpoint jest zbędny —
 * pytamy Supabase bezpośrednio.
 *
 * Trzy zapytania:
 *   • `ilike('display_name', %q%)` — po nazwie.
 *   • `ilike('handle',       %q%)` — po `user_xxx…` (migracja 0012).
 *   • `.eq('id', q)`               — gdy user wklei dokładny UUID.
 *
 * Dwa osobne `.ilike()` (zamiast jednego `.or()`) — `.or()` skleja wejście
 * użytkownika w string filtra PostgREST, co jest powierzchnią injection.
 * `.ilike()` i `.eq()` idą jako parametry zapytania, więc są bezpieczne.
 *
 * Fallbacki:
 *   • baza bez kolumny `handle` (0012 nieruchomione) — tylko display_name,
 *     `handle` w wyniku = `null`;
 *   • gdyby direct query zwróciło 0 wierszy (np. 0017 nieruchomione → RLS
 *     blokuje i PostgREST zwraca 0 bez błędu), staramy się dobić do starego
 *     endpointu — dla zgodności ze starszymi instalacjami.
 */
export async function searchUsers(
  query: string
): Promise<UserSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const pattern = `%${escapeLikePattern(q)}%`;
  const results = new Map<string, UserSearchResult>();

  try {
    const supabase = createClient();

    const [byName, byHandle] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, avatar_url, handle')
        .ilike('display_name', pattern)
        .limit(20),
      supabase
        .from('profiles')
        .select('id, display_name, avatar_url, handle')
        .ilike('handle', pattern)
        .limit(20),
    ]);

    if (!byName.error && !byHandle.error) {
      for (const row of [...(byName.data ?? []), ...(byHandle.data ?? [])]) {
        const r = row as UserSearchResult;
        if (r && typeof r.id === 'string') results.set(r.id, r);
      }
    } else if (byName.error && /handle/i.test(byName.error.message)) {
      // Baza bez kolumny `handle` (0012 nieruchomione).
      const { data } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .ilike('display_name', pattern)
        .limit(20);
      for (const row of data ?? []) {
        const r = row as { id: string; display_name: string | null; avatar_url: string | null };
        if (r && typeof r.id === 'string') {
          results.set(r.id, {
            id: r.id,
            display_name: r.display_name ?? null,
            avatar_url: r.avatar_url ?? null,
            handle: null,
          });
        }
      }
    }

    // Exact UUID lookup — przydaje się, gdy user wkleja pełny UUID: działa
    // niezależnie od wyniku ilike (który na UUID-zie pasuje tylko
    // przypadkiem, przez `%…%`).
    if (UUID_RE.test(q)) {
      const { data } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, handle')
        .eq('id', q)
        .maybeSingle();
      if (data) {
        const r = data as UserSearchResult;
        if (typeof r.id === 'string') results.set(r.id, r);
      }
    }
  } catch {
    // Sieć / wyjątek — fall through do endpointu.
  }

  if (results.size > 0) {
    return Array.from(results.values());
  }

  // Fallback: stary endpoint (może istnieć w starszych instalacjach,
  // w których RLS z 0017 nie jest zaaplikowane). Zostawiamy dla zgodności
  // — jeśli endpoint nie istnieje, po prostu zwróci 404 i pusta tablica.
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
 * Posty zalogowanego użytkownika. Cienka nakładka: wyciąga `user.id`
 * z sesji i deleguje do wspólnego `loadPostsByUser`.
 */
export async function loadMyPosts(): Promise<PostRecord[]> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];
    return loadPostsByUser(supabase, user.id, user.id);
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
 * Pobiera pojedynczy post po ID (widok `/p/[id]`). Zwraca `null` gdy post
 * nie istnieje, został usunięty albo RLS go ukrywa.
 */
export async function loadPost(postId: string): Promise<PostRecord | null> {
  if (!postId) return null;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const first = await supabase
      .from('posts')
      .select(POST_FIELDS)
      .eq('id', postId)
      .maybeSingle();

    if (first.error || !first.data) {
      // Fallback dla bardzo starych schematów.
      if (
        first.error &&
        /skills_before|skills_after|mentor_/i.test(first.error.message)
      ) {
        const fallback = await supabase
          .from('posts')
          .select('id, user_id, caption, image_data, created_at')
          .eq('id', postId)
          .maybeSingle();
        if (fallback.error || !fallback.data) return null;
        const enriched = await enrichPosts(
          supabase,
          user?.id ?? null,
          [fallback.data as unknown as RawPost]
        );
        return enriched[0] ?? null;
      }
      return null;
    }

    const enriched = await enrichPosts(
      supabase,
      user?.id ?? null,
      [first.data as unknown as RawPost]
    );
    return enriched[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Tworzy nowy post (`/community/new`). Wołający przekazuje gotowe
 * `mentorHeader` / `mentorScores` wybrane w `GalleryPicker` oraz
 * `skillsBefore` / `skillsAfter` — snapshots umiejętności przed i po
 * publikacji, używane potem przez `computeDeltas` na `/stats`.
 *
 * Rzuca wyjątkiem przy błędzie — `new/page.tsx` ma wokół tego `try/catch`
 * i wyświetla `e.message`. Zwracany `PostRecord` jest już wzbogacony
 * (autor + liczniki), ale `new/page.tsx` go nie używa — po sukcesie
 * nawiguje na `/community`.
 *
 * Uwaga: to wciąż bezpośredni INSERT do `posts`. Rate-limit `posts`
 * + ban-check + walidacja serwerowa były planowane w PR-S3 i NIE są
 * wdrożone — patrz roadmapa w CLAUDE.md. PR-S4 (gallery) jest od tego
 * niezależne.
 */
export async function createPost(input: {
  caption: string;
  imageDataUrl: string;
  mentorHeader: string | null;
  mentorScores: MentorScore[] | null;
  skillsBefore: Skill[];
  skillsAfter: Skill[];
}): Promise<PostRecord> {
  if (!input?.imageDataUrl) {
    throw new Error('Missing image data.');
  }
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in.');

  // Zapis przez API (PR-S3): serwer pilnuje limitu 20/h, bana i rozmiaru.
  const res = await fetch('/api/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      caption: (input.caption ?? '').trim(),
      imageDataUrl: input.imageDataUrl,
      mentorHeader: input.mentorHeader ?? null,
      mentorScores: input.mentorScores ?? null,
      skillsBefore: Array.isArray(input.skillsBefore) ? input.skillsBefore : [],
      skillsAfter: Array.isArray(input.skillsAfter) ? input.skillsAfter : [],
    }),
  });
  const payload = (await res.json().catch(() => null)) as {
    post?: unknown;
    error?: string;
  } | null;
  if (!res.ok || !payload?.post) {
    throw new Error(payload?.error ?? 'Could not publish the post.');
  }
  const data = payload.post;

  const enriched = await enrichPosts(
    supabase,
    user.id,
    [data as unknown as RawPost]
  );
  const created = enriched[0];
  if (!created) throw new Error('Could not load the created post.');
  return created;
}

/**
 * Snapshot umiejętności z ostatniego posta użytkownika (`skills_after`).
 * `/community/new` używa tego jako `skillsBefore` przy publikacji nowej
 * pracy — jeśli użytkownik nie ma jeszcze żadnego posta, zwracamy pustą
 * tablicę i delta zostanie policzona od zera (czyli pokaże wszystkie
 * umiejętności jako zmianę).
 */
export async function getLastPostSkills(): Promise<Skill[]> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data } = await supabase
      .from('posts')
      .select('skills_after')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const arr = (data as { skills_after?: Skill[] | null } | null)
      ?.skills_after;
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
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

// === Public profile ===

/**
 * Pobiera publiczny profil artysty (`/u/[id]`) wraz z jego opublikowanymi
 * pracami — `u/[id]/page.tsx` używa obu naraz (`const { profile, posts }
 * = data`), więc dwa zapytania są uruchamiane tutaj, pod jednym
 * wywołaniem i jednym stanem „loading".
 *
 * Pełny `select` z profiles; jeśli któraś migracja nie została uruchomiona,
 * schodzimy do węższego zapytania z polami z `0001` — strona artysty
 * pokaże wtedy mniej informacji, ale się nie wywali.
 *
 * Pola tablicowe (`mediums`, `styles`, `featured_skill_keys`, `skills`)
 * normalizujemy do tablic — PostgREST przy `jsonb` / `text[]` potrafi
 * zwrócić `null`, a konsumenci iterują bez sprawdzania. `posts` są
 * wzbogacone tak samo jak w feedzie, więc komentarze / polubienia też
 * działają, jeśli tabele istnieją.
 */
export async function fetchPublicProfile(
  userId: string
): Promise<PublicProfileBundle | null> {
  if (!userId) return null;
  try {
    const supabase = createClient();
    const {
      data: { user: viewer },
    } = await supabase.auth.getUser();

    // Pełny select; `asRecord` normalizuje wynik, bo bez wygenerowanych
    // typów bazy Supabase zwraca `data` jako `GenericStringError`.
    const full = await supabase
      .from('profiles')
      .select(PROFILE_FIELDS_FULL)
      .eq('id', userId)
      .maybeSingle();

    let data = asRecord(full.data);

    // Fallback na pola z `0001`, gdy pełny select trafił w brakującą
    // kolumnę (nieuruchomiona migracja) albo nic nie zwrócił.
    if (full.error || !data) {
      const basic = await supabase
        .from('profiles')
        .select(PROFILE_FIELDS_BASIC)
        .eq('id', userId)
        .maybeSingle();
      if (basic.error) return null;
      data = asRecord(basic.data);
    }

    if (!data) return null;

    const asArray = <T>(value: unknown): T[] =>
      Array.isArray(value) ? (value as T[]) : [];

    const profile: PublicProfile = {
      id: String(data.id ?? userId),
      display_name:
        typeof data.display_name === 'string' ? data.display_name : null,
      handle: typeof data.handle === 'string' ? data.handle : null,
      bio: typeof data.bio === 'string' ? data.bio : null,
      avatar_url:
        typeof data.avatar_url === 'string' ? data.avatar_url : null,
      banner_url:
        typeof data.banner_url === 'string' ? data.banner_url : null,
      tagline: typeof data.tagline === 'string' ? data.tagline : null,
      location: typeof data.location === 'string' ? data.location : null,
      website_url:
        typeof data.website_url === 'string' ? data.website_url : null,
      instagram_handle:
        typeof data.instagram_handle === 'string'
          ? data.instagram_handle
          : null,
      artstation_handle:
        typeof data.artstation_handle === 'string'
          ? data.artstation_handle
          : null,
      mediums: asArray<string>(data.mediums),
      styles: asArray<string>(data.styles),
      featured_skill_keys: asArray<string>(data.featured_skill_keys),
      influences:
        typeof data.influences === 'string' ? data.influences : null,
      open_for_commissions: data.open_for_commissions === true,
      profile_accent:
        typeof data.profile_accent === 'string'
          ? data.profile_accent
          : null,
      profile_banner_pattern:
        typeof data.profile_banner_pattern === 'string'
          ? data.profile_banner_pattern
          : 'none',
      pinned_post_id:
        typeof data.pinned_post_id === 'string'
          ? data.pinned_post_id
          : null,
      skills: asArray<Skill>(data.skills),
      streak_count:
        typeof data.streak_count === 'number' ? data.streak_count : 0,
      streak_last_date:
        typeof data.streak_last_date === 'string'
          ? data.streak_last_date
          : '',
      created_at:
        typeof data.created_at === 'string'
          ? data.created_at
          : new Date().toISOString(),
      is_admin: data.is_admin === true,
      is_banned: data.is_banned === true,
    };

    // Posty tego użytkownika — te same helpery co feed i `/profile`,
    // więc autor / liczniki polubień i komentarzy są spójne wszędzie.
    const posts = await loadPostsByUser(
      supabase,
      userId,
      viewer?.id ?? null
    );

    return { profile, posts };
  } catch {
    return null;
  }
}

// === Gallery (chat → galeria) ===

/**
 * Zapisuje zdjęcie do `gallery_items` i zwraca jego ID. Od PR-S4 publikacja
 * idzie przez `POST /api/gallery` — NIE przez bezpośredni INSERT z klienta.
 *
 * Powody przeniesienia (Wave 1 z roadmapy, PR-S4):
 *   • rate-limit `gallery` (30/h) musi być egzekwowany po stronie serwera
 *     — limiter w `src/lib/rate-limit.ts` żyje w pamięci procesu, więc
 *     klient nie może go ominąć ani zresetować,
 *   • `user_id` bierze endpoint z sesji — nie da się „wstawić zdjęcia za
 *     kogoś” spreparowanym INSERT-em z cudzym `user_id`,
 *   • ban-check `bannedResponseIfBanned` działa (przy bezpośrednim insercie
 *     trigger `enforce_not_banned` go NIE łapał, bo `auth.uid()` jest NULL
 *     w kontekście `service_role`),
 *   • walidacja `createGalleryImageBodySchema` (zod) odrzuca: nie-obraz,
 *     za długą nazwę, za duży base64 — bez potrzeby wchodzenia do bazy.
 *
 * Kontrakt zwracany (`Promise<{ id: string } | null>`) bez zmian — `chat/page.tsx`
 * dostaje `saved?.id` i dopina opinię mentora przez `updateGalleryReview`.
 * `null` przy każdej porażce (429 / 400 / 500 / brak sieci / brak endpointu),
 * tak samo jak wcześniej — bez wyjątku, żeby nie wywalać UI czatu, gdy
 * zapis do galerii nie wyjdzie (to funkcja pomocnicza, nie ścieżka krytyczna).
 */
export async function saveGalleryImage(input: {
  name: string;
  dataUrl: string;
}): Promise<{ id: string } | null> {
  const { name, dataUrl } = input ?? {};
  if (!name || !dataUrl) return null;
  try {
    const res = await fetch('/api/gallery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, dataUrl }),
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as {
      item?: { id?: unknown };
    } | null;
    const id = body?.item?.id;
    return typeof id === 'string' ? { id } : null;
  } catch {
    return null;
  }
}

/**
 * Dopina opinię mentora do wcześniej zapisanego zdjęcia w galerii. Wołane
 * po `saveGalleryImage`, gdy mentor już odpowiedział. `mentor_header` to
 * jednozdaniowe podsumowanie, `mentor_scores` to wynik 1/10 w 6 kategoriach.
 *
 * Sygnatura obiektowa (zgodna z `chat/page.tsx`):
 * `await updateGalleryReview({ id, header, scores })`.
 *
 * RLS na `gallery_items` (`auth.uid() = user_id`) uniemożliwi edycję cudzych
 * zdjęć — dlatego brak filtra po `user_id` w zapytaniu jest bezpieczny.
 * To UPDATE, nie INSERT, więc PR-S4 (rate-limit + ban-check na zapisie)
 * go nie obejmuje — zostaje przy bezpośrednim UPDATE z klienta.
 */
export async function updateGalleryReview(input: {
  id: string;
  header: string | null;
  scores: MentorScore[] | null;
}): Promise<boolean> {
  const { id, header, scores } = input ?? {};
  if (!id) return false;
  try {
    const supabase = createClient();
    const { error } = await supabase
      .from('gallery_items')
      .update({
        mentor_header: header,
        mentor_scores: scores,
      })
      .eq('id', id);
    return !error;
  } catch {
    return false;
  }
}
