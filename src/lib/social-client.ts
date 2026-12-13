'use client';

import type { ReactionKind, ReactionState } from '@/lib/reactions';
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
  /**
   * Flagi moderacji (migracja 0014). Opcjonalne — endpointy, które je
   * zwracają (`/api/profiles/public`, `/api/posts/[id]/comments`), wypełnią
   * je; stare bazy i stare endpointy ich nie znają i pola zostaną
   * `undefined`, więc odznaka po prostu się nie wyrenderuje.
   */
  is_admin?: boolean;
  is_banned?: boolean;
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
  lastHasImage: boolean;
  lastAt: string;
  unread: number;
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  image_data: string | null;
  created_at: string;
  read_at: string | null;
  like_count: number;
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
  actor?: SocialActor | null;
}

export const OPEN_CHAT_EVENT = 'atelier-os:open-chat';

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

const PUBLIC_ACTORS_CHUNK = 50;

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

export async function sendMessage(
  to: string,
  content: string,
  imageData?: string
): Promise<DirectMessage | null> {
  const result = await postMessage(to, content, imageData);
  return result.ok ? result.message : null;
}

export async function sendMessageWithError(
  to: string,
  content: string,
  imageData?: string
): Promise<SendMessageResult> {
  return postMessage(to, content, imageData);
}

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
    return !error;
  } catch {
    return false;
  }
}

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
    return !error;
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

export const GROUP_MAX_MEMBERS = 15;

export interface ChatGroup {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
  avatar_url?: string | null;
  member_count?: number;
  my_role?: 'owner' | 'member';
}

export interface ChatGroupMember {
  group_id: string;
  user_id: string;
  role: 'owner' | 'member';
  joined_at: string;
  user: SocialActor | null;
}

export interface ChatGroupInvite {
  id: string;
  group_id: string;
  invited_user_id: string;
  invited_by: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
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
  sender: SocialActor | null;
}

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
    if (gErr || !group) return null;
    const { error: ownerErr } = await supabase
      .from('chat_group_members')
      .insert({ group_id: group.id, user_id: user.id, role: 'owner' });
    if (ownerErr) return null;
    if (uniqueIds.length > 0) {
      const invites = uniqueIds.map((uid) => ({
        group_id: group.id,
        invited_user_id: uid,
        invited_by: user.id,
      }));
      await supabase.from('chat_group_invites').insert(invites);
    }
    return group as ChatGroup;
  } catch {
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
    const primary = await supabase
      .from('chat_groups')
      .select('id, name, created_by, created_at, avatar_url')
      .in('id', ids);
    let groups: ChatGroup[] | null =
      (primary.data as ChatGroup[] | null) ?? null;
    if (primary.error) {
      if (!/avatar_url/i.test(primary.error.message)) return [];
      const fallback = await supabase
        .from('chat_groups')
        .select('id, name, created_by, created_at')
        .in('id', ids);
      if (fallback.error || !fallback.data) return [];
      groups = fallback.data as ChatGroup[];
    }
    if (!groups) return [];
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
    if (error || !data) return false;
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
      .eq('group_id', groupId)
      .order('joined_at', { ascending: true });
    if (error || !data) return [];
    const rows = data as ChatGroupMember[];
    const ids = rows.map((r) => r.user_id);
    if (ids.length === 0) return [];
    const profileMap = await loadPublicActors(ids);
    return rows.map((r) => ({
      ...r,
      user: profileMap.get(r.user_id) ?? null,
    }));
  } catch {
    return [];
  }
}

/**
 * Dopisuje użytkownika bezpośrednio do członków grupy. Wywołujący musi być
 * właścicielem — pilnuje tego polityka RLS z migracji
 * 0015_group_owner_management.sql. Limit `GROUP_MAX_MEMBERS` liczy razem
 * właściciela.
 */
export async function addGroupMember(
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
    const { count } = await supabase
      .from('chat_group_members')
      .select('*', { count: 'exact', head: true })
      .eq('group_id', groupId);
    if ((count ?? 0) >= GROUP_MAX_MEMBERS) return false;
    const { error } = await supabase
      .from('chat_group_members')
      .insert({ group_id: groupId, user_id: userId, role: 'member' });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Usuwa wskazanego członka z grupy. Blokujemy wywołanie na samym sobie —
 * do tego służy `leaveGroup`, a właściciel nie powinien móc wyrzucić siebie
 * przez panel (musi najpierw usunąć grupę).
 */
export async function removeGroupMember(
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
    if (user.id === userId) return false;
    const { error } = await supabase
      .from('chat_group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

/**
 * Twarde usunięcie grupy przez założyciela. Kolejność: zaproszenia →
 * członkostwa → wiadomości → grupa — działa też wtedy, gdy FK w bazie nie
 * mają `ON DELETE CASCADE`.
 */
export async function deleteGroup(groupId: string): Promise<boolean> {
  if (!groupId) return false;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { data: group, error: readErr } = await supabase
      .from('chat_groups')
      .select('id, created_by')
      .eq('id', groupId)
      .single();
    if (readErr || !group) return false;
    if (group.created_by !== user.id) return false;
    await supabase
      .from('chat_group_invites')
      .delete()
      .eq('group_id', groupId);
    await supabase
      .from('chat_group_members')
      .delete()
      .eq('group_id', groupId);
    await supabase
      .from('chat_group_messages')
      .delete()
      .eq('group_id', groupId);
    const { error } = await supabase
      .from('chat_groups')
      .delete()
      .eq('id', groupId);
    return !error;
  } catch {
    return false;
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
    return !error;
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
    if (memErr) return false;
    const { error: upErr } = await supabase
      .from('chat_group_invites')
      .update({ status: 'accepted' })
      .eq('id', inviteId);
    return !upErr;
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
    if (error || !data) return null;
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

/** Przełącza pieczątkę (backlog #12); `null` = błąd, klient robi rollback. */
export async function togglePostReaction(
  postId: string,
  kind: ReactionKind
): Promise<ReactionState | null> {
  try {
    const res = await fetch(
      `/api/posts/${encodeURIComponent(postId)}/react`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind }),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as ReactionState;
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
