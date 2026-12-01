'use client';

import { createClient } from '@/lib/supabase/client';

export type NotificationType =
  | 'like'
  | 'comment'
  | 'friend_request'
  | 'friend_accept'
  | 'message';

export interface SocialActor {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface SocialNotification {
  id: string;
  type: NotificationType;
  post_id: string | null;
  payload: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
  actor: SocialActor | null;
}

export interface SocialNotifications {
  notifications: SocialNotification[];
  unread: number;
}

export interface Conversation {
  user: SocialActor;
  lastMessage: string;
  /** `true` gdy ostatnia wiadomość to zdjęcie (sam obraz, bez tekstu). */
  lastHasImage: boolean;
  lastAt: string;
  unread: number;
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  /** Pełny `data:image/…;base64,…` URL albo `null` dla wiadomości tekstowej. */
  image_data: string | null;
  created_at: string;
  read_at: string | null;
  /** Liczba serduszek pod tą wiadomością. */
  like_count: number;
  /** Czy zalogowany użytkownik już ją polubił. */
  liked_by_me: boolean;
}

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  author: SocialActor;
}

export type FriendRelationState =
  | 'none'
  | 'pending_out'
  | 'pending_in'
  | 'friends';

export interface FriendRelation {
  state: FriendRelationState;
  friendshipId: string | null;
}

export interface FriendsOverview {
  friends: SocialActor[];
  incoming: SocialActor[];
  outgoing: SocialActor[];
}

export type FriendAction = 'request' | 'accept' | 'decline' | 'remove';

export interface OpenChatDetail {
  userId?: string;
  /**
   * Pełny profil rozmówcy, jeśli nadawca go zna (np. panel znajomych).
   * Dzięki temu nagłówek czatu pokazuje od razu właściwą nazwę i avatar,
   * zamiast czekać na `GET /api/messages` — a gdy to żądanie padnie,
   * nie zostaje wieczne „Artysta".
   */
  actor?: SocialActor | null;
}

export const OPEN_CHAT_EVENT = 'atelier-os:open-chat';

/**
 * Otwiera panel czatu z poziomu dowolnej strony (np. przycisku
 * "Napisz wiadomość" na profilu). Nasłuchuje `SocialHub` w nawigacji.
 *
 * `actor` jest opcjonalny, ale warto go podać, gdy znamy rozmówcę —
 * oszczędza to jeden round-trip i zapobiega migotaniu nagłówka.
 */
export function openChatWithUser(
  userId?: string,
  actor?: SocialActor | null
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<OpenChatDetail>(OPEN_CHAT_EVENT, {
      detail: { userId, actor: actor ?? null },
    })
  );
}

// --- PROFILE PUBLICZNE (karty osób) -------------------------------------

/**
 * Limit ID na jedno żądanie do `/api/profiles/public` — musi być zgodny
 * z `MAX_IDS` w `src/app/api/profiles/public/route.ts`.
 */
const PUBLIC_ACTORS_CHUNK = 50;

/**
 * Karty profili (id + nazwa + avatar) dla listy użytkowników.
 *
 * DLACZEGO NIE `supabase.from('profiles')`
 * ────────────────────────────────────────
 * Polityka z `0001_init.sql` to `profiles select own using (auth.uid() = id)`.
 * Klient przeglądarkowy nie odczyta więc profilu innej osoby — zapytanie
 * zwraca 0 wierszy **bez błędu**, a UI pokazuje `t('common.artist')` / „—".
 * Dlatego wszędzie, gdzie renderujemy drugą osobę (członkowie grupy, autor
 * zaproszenia, nadawca wiadomości grupowej), idziemy przez endpoint serwerowy,
 * który czyta tylko `id, display_name, avatar_url`.
 *
 * Chunkowanie po `PUBLIC_ACTORS_CHUNK` — duża grupa nie przekroczy limitu
 * żądania. Błąd pojedynczego chunka nie wywala całej listy: osoby z niego
 * po prostu dostaną `null` i UI pokaże fallback.
 */
async function loadPublicActors(
  ids: string[]
): Promise<Map<string, SocialActor>> {
  const map = new Map<string, SocialActor>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return map;

  for (let i = 0; i < unique.length; i += PUBLIC_ACTORS_CHUNK) {
    const chunk = unique.slice(i, i + PUBLIC_ACTORS_CHUNK);
    try {
      const res = await fetch(
        `/api/profiles/public?ids=${encodeURIComponent(chunk.join(','))}`
      );
      if (!res.ok) continue;
      const data = await res.json().catch(() => ({}));
      const rows = Array.isArray(data?.profiles)
        ? (data.profiles as SocialActor[])
        : [];
      for (const p of rows) {
        if (p && typeof p.id === 'string') map.set(p.id, p);
      }
    } catch {
      // Offline / 5xx — pomijamy ten chunk, reszta listy renderuje się dalej.
    }
  }

  return map;
}

// --- POWIADOMIENIA -------------------------------------------------------

export async function loadNotifications(): Promise<SocialNotifications> {
  try {
    const res = await fetch('/api/notifications');
    if (!res.ok) return { notifications: [], unread: 0 };
    const data = await res.json();
    return {
      notifications: (data.notifications ?? []) as SocialNotification[],
      unread: typeof data.unread === 'number' ? data.unread : 0,
    };
  } catch {
    return { notifications: [], unread: 0 };
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  try {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_all_read' }),
    });
  } catch {}
}

// --- ZNAJOMI ------------------------------------------------------------

export async function loadFriendRelation(
  userId: string
): Promise<FriendRelation | null> {
  try {
    const res = await fetch(
      `/api/friends?user_id=${encodeURIComponent(userId)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const state = data?.state;
    if (
      state === 'none' ||
      state === 'pending_out' ||
      state === 'pending_in' ||
      state === 'friends'
    ) {
      return { state, friendshipId: data?.friendshipId ?? null };
    }
    return { state: 'none', friendshipId: null };
  } catch {
    return null;
  }
}

export async function loadFriendsOverview(): Promise<FriendsOverview> {
  try {
    const res = await fetch('/api/friends');
    if (!res.ok) return { friends: [], incoming: [], outgoing: [] };
    const data = await res.json();
    return {
      friends: (data.friends ?? []) as SocialActor[],
      incoming: (data.incoming ?? []) as SocialActor[],
      outgoing: (data.outgoing ?? []) as SocialActor[],
    };
  } catch {
    return { friends: [], incoming: [], outgoing: [] };
  }
}

export async function sendFriendAction(
  targetId: string,
  action: FriendAction
): Promise<boolean> {
  try {
    const res = await fetch('/api/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetId, action }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// --- WIADOMOŚCI ---------------------------------------------------------

export async function loadConversations(): Promise<Conversation[]> {
  try {
    const res = await fetch('/api/messages');
    if (!res.ok) return [];
    const data = await res.json();
    return (data.conversations ?? []) as Conversation[];
  } catch {
    return [];
  }
}

export async function loadThread(userId: string): Promise<{
  messages: DirectMessage[];
  user: SocialActor | null;
} | null> {
  try {
    const res = await fetch(
      `/api/messages?with=${encodeURIComponent(userId)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      messages: (data.messages ?? []) as DirectMessage[],
      user: (data.user ?? null) as SocialActor | null,
    };
  } catch {
    return null;
  }
}

export type SendMessageResult =
  | { ok: true; message: DirectMessage }
  | { ok: false; error: string | null };

/**
 * Wspólna ścieżka wysyłki — zwraca też komunikat błędu z serwera, żeby UI
 * mógł powiedzieć CO się stało (np. „Pisać można tylko do znajomych."),
 * a nie tylko „nie udało się".
 */
async function postMessage(
  to: string,
  content: string,
  imageData?: string
): Promise<SendMessageResult> {
  try {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, content, imageData }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const error =
        data && typeof data.error === 'string' ? data.error : null;
      return { ok: false, error };
    }

    const message = (data?.message ?? null) as DirectMessage | null;
    if (!message) return { ok: false, error: null };
    return { ok: true, message };
  } catch {
    return { ok: false, error: null };
  }
}

/**
 * Wysyła wiadomość prywatną — tekst, zdjęcie, albo jedno i drugie.
 *
 * `imageData` to kompletny `data:image/…;base64,…` URL. Serwer waliduje
 * prefiks MIME i limit długości (patrz `createMessageSchema`), więc klient
 * nie może przemycić dowolnego stringa do kolumny `image_data`.
 */
export async function sendMessage(
  to: string,
  content: string,
  imageData?: string
): Promise<DirectMessage | null> {
  const result = await postMessage(to, content, imageData);
  return result.ok ? result.message : null;
}

/** Jak `sendMessage`, ale z komunikatem błędu z serwera. */
export async function sendMessageWithError(
  to: string,
  content: string,
  imageData?: string
): Promise<SendMessageResult> {
  return postMessage(to, content, imageData);
}

/** Przełącza serduszko pod wiadomością i zwraca nowy stan licznika. */
export async function toggleMessageLike(
  messageId: string
): Promise<{ liked: boolean; count: number } | null> {
  try {
    const res = await fetch(
      `/api/messages/${encodeURIComponent(messageId)}/like`,
      { method: 'POST' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      liked: !!data.liked,
      count: typeof data.count === 'number' ? data.count : 0,
    };
  } catch {
    return null;
  }
}

// --- HIDE (per-user) ----------------------------------------------------

/**
 * „Usuń czat" z listy rozmów — chowamy rozmowę wyłącznie u siebie. Wpis
 * trafia do `chat_hidden_conversations` (migracja 0011), a lista rozmów
 * w `SocialHub` powinna go filtrować (patrz `loadHiddenConversationIds`).
 */
export async function hideConversation(peerId: string): Promise<boolean> {
  if (!peerId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase
      .from('chat_hidden_conversations')
      .upsert(
        { user_id: user.id, peer_id: peerId },
        { onConflict: 'user_id,peer_id' }
      );
    if (error) {
      console.error('[social] hideConversation:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Odwrotność `hideConversation` — gdy user chce przywrócić rozmowę. */
export async function unhideConversation(peerId: string): Promise<boolean> {
  if (!peerId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase
      .from('chat_hidden_conversations')
      .delete()
      .eq('user_id', user.id)
      .eq('peer_id', peerId);
    return !error;
  } catch {
    return false;
  }
}

/** Zbiór peer_id, z którymi zalogowany user „ukrył" rozmowę. */
export async function loadHiddenConversationIds(): Promise<Set<string>> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return new Set();
    const { data, error } = await supabase
      .from('chat_hidden_conversations')
      .select('peer_id')
      .eq('user_id', user.id);
    if (error || !data) return new Set();
    return new Set((data as { peer_id: string }[]).map((r) => r.peer_id));
  } catch {
    return new Set();
  }
}

/**
 * „Usuń wiadomość" w rozmowie 1:1 — chowamy pojedynczą wiadomość wyłącznie
 * u siebie. Drugiej stronie zostaje. Przed wyświetleniem wątku pobierz
 * `loadHiddenMessageIds` i odfiltruj.
 */
export async function hideMessage(messageId: string): Promise<boolean> {
  if (!messageId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase
      .from('chat_hidden_messages')
      .upsert(
        { user_id: user.id, message_id: messageId },
        { onConflict: 'user_id,message_id' }
      );
    if (error) {
      console.error('[social] hideMessage:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function loadHiddenMessageIds(): Promise<Set<string>> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return new Set();
    const { data, error } = await supabase
      .from('chat_hidden_messages')
      .select('message_id')
      .eq('user_id', user.id);
    if (error || !data) return new Set();
    return new Set(
      (data as { message_id: string }[]).map((r) => r.message_id)
    );
  } catch {
    return new Set();
  }
}

// --- GRUPY --------------------------------------------------------------

export const GROUP_MAX_MEMBERS = 15;

export interface ChatGroup {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
  /**
   * Zdjęcie grupy jako `data:image/…;base64,…` albo URL. `null`/`undefined`
   * oznacza brak — UI pokaże domyślną ikonę. Pole dodane w migracji 0012;
   * na starszych bazach `loadMyGroups` użyje fallbacku i zostawi to pole
   * nieustawione.
   */
  avatar_url?: string | null;
  /** Opcjonalne — wypełnia `loadMyGroups()`. */
  member_count?: number;
  /** Opcjonalne — Twoja rola w grupie. */
  my_role?: 'owner' | 'member';
}

export interface ChatGroupMember {
  group_id: string;
  user_id: string;
  role: 'owner' | 'member';
  joined_at: string;
  /** Profil do awatara/nazwy — doładowywany po `loadGroupMembers`. */
  user: SocialActor | null;
}

export interface ChatGroupInvite {
  id: string;
  group_id: string;
  invited_user_id: string;
  invited_by: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  /** Doładowywane po `loadPendingGroupInvites`. */
  group?: { id: string; name: string } | null;
  inviter?: SocialActor | null;
}

export interface GroupMessage {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  image_data: string | null;
  created_at: string;
  deleted_at: string | null;
  /** Profil nadawcy — do awatara przy każdej wiadomości. */
  sender: SocialActor | null;
}

/**
 * Tworzy grupę + dopisuje twórcę jako `owner` i wysyła zaproszenia
 * (`status='pending'`) do wybranych osób. `memberIds` NIE zawierają
 * właściciela — limit to `memberCount + 1 <= GROUP_MAX_MEMBERS`.
 */
export async function createGroup(input: {
  name: string;
  memberIds: string[];
}): Promise<ChatGroup | null> {
  const trimmed = input.name.trim();
  if (!trimmed) return null;
  const uniqueIds = Array.from(new Set(input.memberIds.filter(Boolean)));
  if (uniqueIds.length > GROUP_MAX_MEMBERS - 1) return null;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: group, error: gErr } = await supabase
      .from('chat_groups')
      .insert({ name: trimmed, created_by: user.id })
      .select('id, name, created_by, created_at')
      .single();
    if (gErr || !group) {
      console.error('[social] createGroup:', gErr?.message);
      return null;
    }

    // Właściciel od razu w grupie.
    const { error: ownerErr } = await supabase
      .from('chat_group_members')
      .insert({ group_id: group.id, user_id: user.id, role: 'owner' });
    if (ownerErr) {
      console.error('[social] createGroup(owner):', ownerErr.message);
      return null;
    }

    // Zaproszenia — każdy musi je zaakceptować osobno.
    if (uniqueIds.length > 0) {
      const invites = uniqueIds.map((uid) => ({
        group_id: group.id,
        invited_user_id: uid,
        invited_by: user.id,
      }));
      const { error: iErr } = await supabase
        .from('chat_group_invites')
        .insert(invites);
      if (iErr) {
        console.error('[social] createGroup(invites):', iErr.message);
      }
    }

    return group as ChatGroup;
  } catch (e) {
    console.error('[social] createGroup(throw):', e);
    return null;
  }
}

export async function loadMyGroups(): Promise<ChatGroup[]> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: memberships, error: mErr } = await supabase
      .from('chat_group_members')
      .select('group_id, role')
      .eq('user_id', user.id);
    if (mErr || !memberships || memberships.length === 0) return [];

    const ids = (memberships as { group_id: string }[]).map((m) => m.group_id);

    // Preferowana ścieżka: z kolumną avatar_url (po migracji 0012).
    const primary = await supabase
      .from('chat_groups')
      .select('id, name, created_by, created_at, avatar_url')
      .in('id', ids);

    let groups: ChatGroup[] | null =
      (primary.data as ChatGroup[] | null) ?? null;

    if (primary.error) {
      // Fallback dla baz sprzed migracji 0012. Bez niego cała lista grup
      // znikałaby po cichu („column avatar_url does not exist").
      if (!/avatar_url/i.test(primary.error.message)) return [];
      const fallback = await supabase
        .from('chat_groups')
        .select('id, name, created_by, created_at')
        .in('id', ids);
      if (fallback.error || !fallback.data) return [];
      groups = fallback.data as ChatGroup[];
    }

    if (!groups) return [];

    // Zlicz członków i dołóż role.
    const { data: counts } = await supabase
      .from('chat_group_members')
      .select('group_id')
      .in('group_id', ids);
    const countMap = new Map<string, number>();
    (counts ?? []).forEach((row: { group_id: string }) => {
      countMap.set(row.group_id, (countMap.get(row.group_id) ?? 0) + 1);
    });

    const roleMap = new Map<string, 'owner' | 'member'>();
    (memberships as { group_id: string; role: string }[]).forEach((m) => {
      roleMap.set(m.group_id, m.role === 'owner' ? 'owner' : 'member');
    });

    return groups.map((g) => ({
      ...g,
      member_count: countMap.get(g.id) ?? 0,
      my_role: roleMap.get(g.id) ?? 'member',
    }));
  } catch {
    return [];
  }
}

/**
 * Aktualizuje metadane grupy — nazwę i/lub zdjęcie.
 *
 * Uprawnienia pilnuje baza: polityka `chat_groups owner update` oraz trigger
 * `chat_groups_owner_only_fields_trg` z migracji 0012.
 *
 * `.select('id').single()` na końcu jest KONIECZNE, żeby odróżnić
 * „zaktualizowano dokładnie 1 wiersz” od „RLS wyfiltrował wiersz, więc
 * 0 wierszy zmieniono”. Bez selecta Supabase zwraca `{data: null, error:
 * null}` w obu przypadkach i UI pokazuje fałszywy sukces — a po kolejnym
 * pollingu (`loadMyGroups` co 25 s) nazwa/zdjęcie wracają do starej wersji.
 *
 * `avatar_url`: `undefined` = nie ruszaj, `null` = usuń zdjęcie,
 * string = nowy `data:image/…` URL.
 */
export async function updateGroupMeta(
  groupId: string,
  patch: { name?: string; avatar_url?: string | null }
): Promise<boolean> {
  if (!groupId) return false;

  const update: Record<string, string | null> = {};

  if (typeof patch.name === 'string') {
    const trimmed = patch.name.trim();
    if (!trimmed) return false;
    if (trimmed.length > 60) return false;
    update.name = trimmed;
  }

  if (patch.avatar_url !== undefined) {
    update.avatar_url = patch.avatar_url;
  }

  if (Object.keys(update).length === 0) return true;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data, error } = await supabase
      .from('chat_groups')
      .update(update)
      .eq('id', groupId)
      .select('id')
      .single();

    if (error) {
      console.error('[social] updateGroupMeta:', error.message);
      return false;
    }
    if (!data) {
      // Teoretycznie `.single()` już by rzuciło błąd, ale zostawiamy guard,
      // żeby typ był bezpieczny i log był jednoznaczny.
      console.error('[social] updateGroupMeta: no row updated');
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function loadGroupMembers(
  groupId: string
): Promise<ChatGroupMember[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('chat_group_members')
      .select('group_id, user_id, role, joined_at')
      .eq('group_id', groupId);
    if (error || !data) return [];

    const rows = data as ChatGroupMember[];
    const ids = rows.map((r) => r.user_id);
    if (ids.length === 0) return [];

    // Profile innych osób: RLS na `profiles` wpuszcza tylko własny wiersz,
    // więc idziemy przez endpoint serwerowy (3 publiczne kolumny).
    const profileMap = await loadPublicActors(ids);

    return rows.map((r) => ({
      ...r,
      user: profileMap.get(r.user_id) ?? null,
    }));
  } catch {
    return [];
  }
}

export async function inviteToGroup(
  groupId: string,
  userId: string
): Promise<boolean> {
  if (!groupId || !userId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { error } = await supabase
      .from('chat_group_invites')
      .insert({
        group_id: groupId,
        invited_user_id: userId,
        invited_by: user.id,
      });
    if (error) {
      console.error('[social] inviteToGroup:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function loadPendingGroupInvites(): Promise<ChatGroupInvite[]> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];
    const { data, error } = await supabase
      .from('chat_group_invites')
      .select('id, group_id, invited_user_id, invited_by, status, created_at')
      .eq('invited_user_id', user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (error || !data) return [];

    const rows = data as ChatGroupInvite[];
    if (rows.length === 0) return [];

    const groupIds = Array.from(new Set(rows.map((r) => r.group_id)));
    const inviterIds = Array.from(new Set(rows.map((r) => r.invited_by)));

    const { data: groups } = await supabase
      .from('chat_groups')
      .select('id, name')
      .in('id', groupIds);
    const groupMap = new Map<string, { id: string; name: string }>();
    (groups ?? []).forEach((g: { id: string; name: string }) =>
      groupMap.set(g.id, g)
    );

    // Zapraszający nie jest jeszcze znajomym w sensie wiersza w `profiles`
    // dostępnym przez RLS — czytamy go przez endpoint serwerowy.
    const profileMap = await loadPublicActors(inviterIds);

    return rows.map((r) => ({
      ...r,
      group: groupMap.get(r.group_id) ?? null,
      inviter: profileMap.get(r.invited_by) ?? null,
    }));
  } catch {
    return [];
  }
}

/**
 * Akceptacja zaproszenia: insert do członków z rolą `member`, potem
 * status = `accepted`. Kolejność ma znaczenie — jeśli insert członka padnie
 * (np. limit 15), zaproszenie zostaje `pending` i można spróbować ponownie
 * / odrzucić.
 */
export async function acceptGroupInvite(inviteId: string): Promise<boolean> {
  if (!inviteId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;

    const { data: invite, error: readErr } = await supabase
      .from('chat_group_invites')
      .select('id, group_id, invited_user_id, status')
      .eq('id', inviteId)
      .single();
    if (readErr || !invite) return false;
    if (invite.invited_user_id !== user.id) return false;
    if (invite.status !== 'pending') return false;

    const { error: memErr } = await supabase
      .from('chat_group_members')
      .insert({
        group_id: invite.group_id,
        user_id: user.id,
        role: 'member',
      });
    if (memErr) {
      console.error('[social] acceptGroupInvite(member):', memErr.message);
      return false;
    }

    const { error: upErr } = await supabase
      .from('chat_group_invites')
      .update({ status: 'accepted' })
      .eq('id', inviteId);
    if (upErr) {
      console.error('[social] acceptGroupInvite(status):', upErr.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function declineGroupInvite(inviteId: string): Promise<boolean> {
  if (!inviteId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase
      .from('chat_group_invites')
      .update({ status: 'declined' })
      .eq('id', inviteId)
      .eq('invited_user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

export async function leaveGroup(groupId: string): Promise<boolean> {
  if (!groupId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { error } = await supabase
      .from('chat_group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

export async function loadGroupMessages(
  groupId: string
): Promise<GroupMessage[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('chat_group_messages')
      .select(
        'id, group_id, sender_id, content, image_data, created_at, deleted_at'
      )
      .eq('group_id', groupId)
      .order('created_at', { ascending: true });
    if (error || !data) return [];

    const rows = data as GroupMessage[];
    const senderIds = Array.from(new Set(rows.map((r) => r.sender_id)));
    if (senderIds.length === 0) {
      return rows.map((r) => ({ ...r, sender: null }));
    }

    // Nadawcy to inne osoby — RLS na `profiles` nie wpuści ich klientowi,
    // dlatego profile dociągamy przez endpoint serwerowy.
    const profileMap = await loadPublicActors(senderIds);

    return rows.map((r) => ({
      ...r,
      sender: profileMap.get(r.sender_id) ?? null,
    }));
  } catch {
    return [];
  }
}

export async function sendGroupMessage(
  groupId: string,
  content: string,
  imageData?: string
): Promise<GroupMessage | null> {
  if (!groupId) return null;
  const trimmed = content.trim();
  if (!trimmed && !imageData) return null;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('chat_group_messages')
      .insert({
        group_id: groupId,
        sender_id: user.id,
        content: trimmed,
        image_data: imageData ?? null,
      })
      .select(
        'id, group_id, sender_id, content, image_data, created_at, deleted_at'
      )
      .single();
    if (error || !data) {
      console.error('[social] sendGroupMessage:', error?.message);
      return null;
    }
    return { ...(data as GroupMessage), sender: null };
  } catch {
    return null;
  }
}

export async function deleteGroupMessage(
  messageId: string
): Promise<boolean> {
  if (!messageId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    // Soft-delete — sender_id = auth.uid() pilnuje RLS z 0011.
    const { error } = await supabase
      .from('chat_group_messages')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', messageId)
      .eq('sender_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

// --- POLUBIENIA I KOMENTARZE -------------------------------------------

export async function togglePostLike(
  postId: string
): Promise<{ liked: boolean; count: number } | null> {
  try {
    const res = await fetch(
      `/api/posts/${encodeURIComponent(postId)}/like`,
      { method: 'POST' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      liked: !!data.liked,
      count: typeof data.count === 'number' ? data.count : 0,
    };
  } catch {
    return null;
  }
}

export async function loadPostComments(
  postId: string
): Promise<PostComment[]> {
  try {
    const res = await fetch(
      `/api/posts/${encodeURIComponent(postId)}/comments`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.comments ?? []) as PostComment[];
  } catch {
    return [];
  }
}

export async function addPostComment(
  postId: string,
  content: string
): Promise<PostComment | null> {
  try {
    const res = await fetch(
      `/api/posts/${encodeURIComponent(postId)}/comments`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return (data.comment ?? null) as PostComment | null;
  } catch {
    return null;
  }
}
