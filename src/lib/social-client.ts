'use client';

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
