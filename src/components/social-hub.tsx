'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Camera,
  Check,
  ChevronLeft,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Send,
  Smile,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { fileToResizedDataUrl, timeAgo } from '@/lib/community-client';
import {
  ChatGroup,
  ChatGroupInvite,
  ChatGroupMember,
  Conversation,
  DirectMessage,
  GROUP_MAX_MEMBERS,
  GroupMessage,
  OPEN_CHAT_EVENT,
  OpenChatDetail,
  SocialActor,
  SocialNotification,
  acceptGroupInvite,
  addGroupMember,
  createGroup,
  declineGroupInvite,
  deleteGroup,
  hideConversation,
  hideMessage,
  leaveGroup,
  loadConversations,
  loadFriendsOverview,
  loadGroupMembers,
  loadGroupMessages,
  loadHiddenConversationIds,
  loadHiddenMessageIds,
  loadMyGroups,
  loadNotifications,
  loadPendingGroupInvites,
  loadThread,
  markAllNotificationsRead,
  removeGroupMember,
  sendFriendAction,
  sendGroupMessage,
  sendMessageWithError,
  toggleMessageLike,
  updateGroupMeta,
} from '@/lib/social-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { CameraCapture } from '@/components/camera-capture';
import { EmojiPicker } from '@/components/emoji-picker';

type TranslateFn = (
  key: TranslationKey,
  vars?: Record<string, string | number>
) => string;

/** Zdjęcie musi się zmieścić w limicie zanim trafi do kompresji. */
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;

interface PendingAttachment {
  file: File;
  previewUrl: string;
}

function describeNotification(n: SocialNotification, t: TranslateFn): string {
  const who = n.actor?.display_name?.trim() || t('common.artist');
  const preview =
    n.payload && typeof n.payload.preview === 'string'
      ? n.payload.preview
      : '';

  switch (n.type) {
    case 'like':
      return t('social.notifLike', { who });
    case 'comment':
      return preview
        ? t('social.notifComment', { who, preview })
        : t('social.notifCommentNoPreview', { who });
    case 'friend_request':
      return t('social.notifFriendRequest', { who });
    case 'friend_accept':
      return t('social.notifFriendAccept', { who });
    case 'message':
      return preview
        ? t('social.notifMessage', { who, preview })
        : t('social.notifMessageNoPreview', { who });
    default:
      return t('social.notifDefault');
  }
}

function Avatar({
  actor,
  size = 32,
}: {
  actor: { display_name: string | null; avatar_url: string | null } | null;
  size?: number;
}) {
  const initial = (actor?.display_name?.[0] ?? '?').toUpperCase();
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-white"
      style={{
        width: size,
        height: size,
        fontSize: size <= 28 ? 10 : 12,
        background: actor?.avatar_url
          ? undefined
          : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
      }}
    >
      {actor?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={actor.avatar_url}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        initial
      )}
    </span>
  );
}

function GroupAvatar({
  url,
  size = 32,
}: {
  url?: string | null;
  size?: number;
}) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        className="shrink-0 rounded-full border border-line/60 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full text-white"
      style={{
        width: size,
        height: size,
        background:
          'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
      }}
    >
      <Users size={size <= 28 ? 12 : 15} strokeWidth={2} />
    </span>
  );
}

export function SocialHub() {
  const { user } = useSession();
  const router = useRouter();
  const { t, language } = useI18n();

  // ---- Panel visibility -------------------------------------------------
  const [mounted, setMounted] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  // ---- Notifications ----------------------------------------------------
  const [notifications, setNotifications] = useState<SocialNotification[]>(
    []
  );
  const [unreadNotif, setUnreadNotif] = useState(0);
  const [groupInvites, setGroupInvites] = useState<ChatGroupInvite[]>([]);

  // ---- Conversation list (1:1 + groups) --------------------------------
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [myGroups, setMyGroups] = useState<ChatGroup[]>([]);
  const [hiddenConvIds, setHiddenConvIds] = useState<Set<string>>(new Set());

  // ---- 1:1 thread -------------------------------------------------------
  const [activeUser, setActiveUser] = useState<SocialActor | null>(null);
  const [thread, setThread] = useState<DirectMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState(false);
  const [hiddenMsgIds, setHiddenMsgIds] = useState<Set<string>>(new Set());

  // ---- Group thread -----------------------------------------------------
  const [activeGroup, setActiveGroup] = useState<ChatGroup | null>(null);
  const [groupThread, setGroupThread] = useState<GroupMessage[]>([]);
  const [groupThreadLoading, setGroupThreadLoading] = useState(false);
  const [groupThreadError, setGroupThreadError] = useState(false);

  // ---- Composer ---------------------------------------------------------
  const [input, setInput] = useState('');
  const [sendBusy, setSendBusy] = useState(false);
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [attachNotice, setAttachNotice] = useState<string | null>(null);
  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());
  const [showEmoji, setShowEmoji] = useState(false);
  const [showCamera, setShowCamera] = useState(false);

  // ---- UI helpers -------------------------------------------------------
  const [toast, setToast] = useState<SocialNotification | null>(null);
  const [friendBusyId, setFriendBusyId] = useState<string | null>(null);
  const [groupBusyId, setGroupBusyId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // ---- New-group modal --------------------------------------------------
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState<Set<string>>(
    new Set()
  );
  const [newGroupBusy, setNewGroupBusy] = useState(false);
  const [friends, setFriends] = useState<SocialActor[]>([]);

  // ---- Edit-group modal (owner-only) ------------------------------------
  const [manageGroup, setManageGroup] = useState<ChatGroup | null>(null);
  const [manageName, setManageName] = useState('');
  const [managePhoto, setManagePhoto] = useState<PendingAttachment | null>(
    null
  );
  const [manageBusy, setManageBusy] = useState(false);
  const [manageNotice, setManageNotice] = useState<string | null>(null);
  const [manageMembers, setManageMembers] = useState<ChatGroupMember[]>([]);
  const [manageMembersLoading, setManageMembersLoading] = useState(false);
  const [manageAddUserId, setManageAddUserId] = useState('');
  const [manageRemovingId, setManageRemovingId] = useState<string | null>(
    null
  );

  // ---- Refs -------------------------------------------------------------
  const seenRef = useRef<Set<string>>(new Set());
  const primedRef = useRef(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const manageFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // ---- Loaders ----------------------------------------------------------
  const refreshNotifications = useCallback(async () => {
    const data = await loadNotifications();
    setNotifications(data.notifications);
    setUnreadNotif(data.unread);

    if (!primedRef.current) {
      for (const n of data.notifications) seenRef.current.add(n.id);
      primedRef.current = true;
      return;
    }

    const fresh = data.notifications.find((n) => !seenRef.current.has(n.id));
    for (const n of data.notifications) seenRef.current.add(n.id);
    if (fresh) setToast(fresh);
  }, []);

  const refreshGroupInvites = useCallback(async () => {
    const list = await loadPendingGroupInvites();
    // Odrzucamy zaproszenia do grup, do których już należymy. W teorii trigger
    // RLS nie powinien takich wpuścić, ale przy dwóch zaproszeniach wysłanych
    // w krótkim odstępie (np. w tej samej grupie przez różnych ownerów)
    // zaproszenie potrafi zostać `pending` nawet po dołączeniu.
    setGroupInvites(list);
  }, []);

  const refreshConversations = useCallback(async () => {
    const [list, groups, hidden] = await Promise.all([
      loadConversations(),
      loadMyGroups(),
      loadHiddenConversationIds(),
    ]);
    setConversations(list);
    setMyGroups(groups);
    setHiddenConvIds(hidden);
  }, []);

  const clearAttachment = useCallback(() => {
    setAttachment((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setAttachNotice(null);
  }, []);

  // ---- Boot / polling ---------------------------------------------------
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setConversations([]);
      setMyGroups([]);
      setGroupInvites([]);
      setUnreadNotif(0);
      setActiveUser(null);
      setActiveGroup(null);
      setThread([]);
      setGroupThread([]);
      setThreadError(false);
      setGroupThreadError(false);
      setNotifOpen(false);
      setChatOpen(false);
      setToast(null);
      setAttachment(null);
      setOpenMenuId(null);
      setShowNewGroup(false);
      setManageGroup(null);
      setManageName('');
      setManagePhoto((prev) => {
        if (prev) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
      setManageNotice(null);
      setManageBusy(false);
      setManageMembers([]);
      setManageMembersLoading(false);
      setManageAddUserId('');
      setManageRemovingId(null);
      primedRef.current = false;
      seenRef.current.clear();
      return;
    }

    refreshNotifications();
    refreshGroupInvites();
    refreshConversations();

    const nTimer = setInterval(refreshNotifications, 15000);
    const cTimer = setInterval(refreshConversations, 25000);
    const iTimer = setInterval(refreshGroupInvites, 25000);

    return () => {
      clearInterval(nTimer);
      clearInterval(cTimer);
      clearInterval(iTimer);
    };
  }, [
    user?.id,
    refreshNotifications,
    refreshGroupInvites,
    refreshConversations,
  ]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sprzątanie podglądów (attachments + zdjęcie grupy) przy odmontowaniu.
  useEffect(
    () => () => {
      setAttachment((prev) => {
        if (prev) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
      setManagePhoto((prev) => {
        if (prev) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
    },
    []
  );

  // Zamykanie 3-kropkowego menu klikiem poza nim.
  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [openMenuId]);

  // Deep-link: otwarcie czatu z dowolnego miejsca w aplikacji (np. z profilu).
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handler = (event: Event) => {
      const detail = (event as CustomEvent<OpenChatDetail>).detail;
      setNotifOpen(false);
      setToast(null);
      setChatOpen(true);
      setActiveGroup(null);
      setGroupThread([]);
      setGroupThreadError(false);
      if (detail?.userId) {
        const targetId = detail.userId;
        const actor = detail.actor ?? null;
        setActiveUser((prev) => {
          if (prev?.id === targetId) return prev;
          if (actor && actor.id === targetId) return actor;
          return { id: targetId, display_name: null, avatar_url: null };
        });
      } else {
        setActiveUser(null);
        setThread([]);
      }
    };

    window.addEventListener(OPEN_CHAT_EVENT, handler);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, handler);
  }, []);

  // Czyścimy szkic (tekst + załącznik) przy każdej zmianie rozmówcy/grupy.
  useEffect(() => {
    setInput('');
    setShowEmoji(false);
    clearAttachment();
  }, [activeUser?.id, activeGroup?.id, clearAttachment]);

  // ---- Load 1:1 thread --------------------------------------------------
  useEffect(() => {
    if (!chatOpen || !activeUser?.id || !user) return;

    const targetId = activeUser.id;
    let cancelled = false;

    setThread([]);
    setThreadLoading(true);
    setThreadError(false);

    const load = async () => {
      const [data, hidden] = await Promise.all([
        loadThread(targetId),
        loadHiddenMessageIds(),
      ]);
      if (cancelled) return;
      if (!data) {
        setThreadError(true);
        return;
      }
      setThreadError(false);
      setHiddenMsgIds(hidden);
      setThread(data.messages.filter((m) => !hidden.has(m.id)));
      if (data.user) {
        const profile = data.user;
        setActiveUser((prev) =>
          prev && prev.id === profile.id
            ? {
                ...prev,
                display_name: profile.display_name,
                avatar_url: profile.avatar_url,
              }
            : prev
        );
      }
    };

    load().finally(() => {
      if (!cancelled) setThreadLoading(false);
    });

    const timer = setInterval(load, 6000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [chatOpen, activeUser?.id, user?.id]);

  // ---- Load group thread ------------------------------------------------
  useEffect(() => {
    if (!chatOpen || !activeGroup?.id || !user) return;

    const groupId = activeGroup.id;
    let cancelled = false;

    setGroupThread([]);
    setGroupThreadLoading(true);
    setGroupThreadError(false);

    const load = async () => {
      const data = await loadGroupMessages(groupId);
      if (cancelled) return;
      // `loadGroupMessages` zwraca [] także przy błędzie (np. brak migracji),
      // więc nie odróżniamy „pusty wątek" od „serwer padł". Błąd sieci
      // wyłapiemy przy następnym pollingu/refetch.
      setGroupThreadError(false);
      setGroupThread(data);
    };

    load().finally(() => {
      if (!cancelled) setGroupThreadLoading(false);
    });

    const timer = setInterval(load, 6000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [chatOpen, activeGroup?.id, user?.id]);

  // Autoscroll: osobne efekty dla 1:1 i grup (ten sam scroller).
  useEffect(() => {
    threadRef.current?.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [thread, threadLoading, groupThread, groupThreadLoading]);

  if (!user) return null;

  // ---- Derived ---------------------------------------------------------
  const visibleConversations = conversations.filter(
    (c) => !hiddenConvIds.has(c.user.id)
  );
  const unreadMessages = visibleConversations.reduce(
    (acc, c) => acc + c.unread,
    0
  );
  const unreadTotal = unreadNotif + groupInvites.length;
  const manageMemberIds = new Set(manageMembers.map((m) => m.user_id));
  const manageAvailableFriends = friends.filter(
    (f) => !manageMemberIds.has(f.id)
  );

  // ---- Notification actions --------------------------------------------
  function openNotifications() {
    setChatOpen(false);
    setToast(null);
    setNotifOpen(true);
    refreshGroupInvites();
    if (unreadNotif > 0) {
      markAllNotificationsRead().then(() => {
        setUnreadNotif(0);
        setNotifications((prev) =>
          prev.map((n) => ({
            ...n,
            read_at: n.read_at ?? new Date().toISOString(),
          }))
        );
      });
    }
  }

  function openPost(postId: string) {
    setNotifOpen(false);
    setChatOpen(false);
    setToast(null);
    router.push(`/p/${postId}`);
  }

  function toggleChat() {
    setNotifOpen(false);
    setToast(null);
    setOpenMenuId(null);
    // Klik w ikonę wiadomości w nawigacji ma zawsze otwierać LISTĘ rozmów,
    // a nie ostatnio otwarty wątek. Deep-linki idą przez `openChatWithUser`
    // albo `setActiveUser` i tam `activeUser`/`activeGroup` ustawia się jawnie.
    if (!chatOpen) {
      setActiveUser(null);
      setActiveGroup(null);
      setThread([]);
      setGroupThread([]);
      setThreadError(false);
      setGroupThreadError(false);
      setInput('');
      setShowEmoji(false);
      clearAttachment();
    }
    setChatOpen((v) => !v);
  }

  function backToConversations() {
    setActiveUser(null);
    setActiveGroup(null);
    setThread([]);
    setGroupThread([]);
    setThreadError(false);
    setGroupThreadError(false);
    setInput('');
    setShowEmoji(false);
    clearAttachment();
    setOpenMenuId(null);
  }

  function openUserThread(actor: SocialActor) {
    setActiveGroup(null);
    setGroupThread([]);
    setGroupThreadError(false);
    setActiveUser(actor);
    setOpenMenuId(null);
  }

  function openGroupThread(group: ChatGroup) {
    setActiveUser(null);
    setThread([]);
    setThreadError(false);
    setActiveGroup(group);
    setOpenMenuId(null);
  }

  // ---- Composer --------------------------------------------------------
  function onPickFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAttachNotice(t('social.notImage'));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setAttachNotice(t('social.imageTooLarge'));
      return;
    }
    setAttachNotice(null);
    setAttachment((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return { file, previewUrl: URL.createObjectURL(file) };
    });
  }

  function onCameraCapture(dataUrl: string) {
    try {
      const idx = dataUrl.indexOf(',');
      if (idx < 0) return;
      const header = dataUrl.slice(0, idx);
      const base64 = dataUrl.slice(idx + 1);
      const mime = /data:([^;]+)/.exec(header)?.[1] ?? 'image/jpeg';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const file = new File([bytes], `camera-${Date.now()}.jpg`, {
        type: mime,
      });
      if (file.size > MAX_IMAGE_SIZE) {
        setAttachNotice(t('social.imageTooLarge'));
        return;
      }
      setAttachNotice(null);
      setAttachment((prev) => {
        if (prev) URL.revokeObjectURL(prev.previewUrl);
        return { file, previewUrl: URL.createObjectURL(file) };
      });
    } catch {
      setAttachNotice(t('social.sendImageError'));
    }
  }

  function onEmojiPick(emoji: string) {
    setInput((v) => v + emoji);
  }

  async function submitMessage() {
    const text = input.trim();
    if ((!text && !attachment) || sendBusy) return;
    if (!activeUser && !activeGroup) return;

    setSendBusy(true);
    setAttachNotice(null);

    let imageData: string | undefined;
    if (attachment) {
      try {
        imageData = await fileToResizedDataUrl(attachment.file, 1400, 0.85);
      } catch {
        setAttachNotice(t('social.sendImageError'));
        setSendBusy(false);
        return;
      }
    }

    if (activeUser) {
      const result = await sendMessageWithError(
        activeUser.id,
        text,
        imageData
      );
      if (result.ok) {
        const sent = result.message;
        setThread((prev) =>
          prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
        );
        setInput('');
        setShowEmoji(false);
        clearAttachment();
        setThreadError(false);
        refreshConversations();
      } else {
        setAttachNotice(
          result.error ??
            (attachment
              ? t('social.sendImageError')
              : t('social.sendMessageError'))
        );
      }
    } else if (activeGroup) {
      const sent = await sendGroupMessage(activeGroup.id, text, imageData);
      if (sent) {
        setGroupThread((prev) =>
          prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
        );
        setInput('');
        setShowEmoji(false);
        clearAttachment();
        setGroupThreadError(false);
      } else {
        setAttachNotice(
          attachment ? t('social.sendImageError') : t('social.sendMessageError')
        );
      }
    }

    setSendBusy(false);
  }

  // ---- Message actions -------------------------------------------------
  async function handleLikeMessage(messageId: string) {
    if (likingIds.has(messageId)) return;
    setLikingIds((prev) => {
      const next = new Set(prev);
      next.add(messageId);
      return next;
    });

    const result = await toggleMessageLike(messageId);
    if (result) {
      setThread((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, liked_by_me: result.liked, like_count: result.count }
            : m
        )
      );
    }

    setLikingIds((prev) => {
      const next = new Set(prev);
      next.delete(messageId);
      return next;
    });
  }

  async function handleHideMessage1to1(messageId: string) {
    if (!window.confirm(t('chat.confirmDeleteMessage'))) return;
    const ok = await hideMessage(messageId);
    if (!ok) {
      setAttachNotice(t('chat.deleteMessageError'));
      return;
    }
    setHiddenMsgIds((prev) => {
      const next = new Set(prev);
      next.add(messageId);
      return next;
    });
    setThread((prev) => prev.filter((m) => m.id !== messageId));
  }

  async function handleDeleteGroupMessage(messageId: string) {
    if (!window.confirm(t('chat.confirmDeleteMessage'))) return;
    const supabase = await import('@/lib/supabase/client').then((m) =>
      m.createClient()
    );
    const {
      data: { user: me },
    } = await supabase.auth.getUser();
    if (!me) return;
    const { error } = await supabase
      .from('chat_group_messages')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', messageId)
      .eq('sender_id', me.id);
    if (error) {
      setAttachNotice(t('chat.deleteMessageError'));
      return;
    }
    setGroupThread((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, deleted_at: new Date().toISOString(), content: '' }
          : m
      )
    );
  }

  // ---- Conversation actions -------------------------------------------
  async function handleDeleteConversation(peerId: string) {
    if (!window.confirm(t('chat.confirmDeleteChat'))) return;
    setOpenMenuId(null);
    const ok = await hideConversation(peerId);
    if (!ok) {
      setAttachNotice(t('chat.deleteChatError'));
      return;
    }
    setHiddenConvIds((prev) => {
      const next = new Set(prev);
      next.add(peerId);
      return next;
    });
    setConversations((prev) => prev.filter((c) => c.user.id !== peerId));
    if (activeUser?.id === peerId) backToConversations();
  }

  async function handleLeaveGroup(groupId: string) {
    if (!window.confirm(t('chat.group.leaveConfirm'))) return;
    setOpenMenuId(null);
    const ok = await leaveGroup(groupId);
    if (!ok) {
      setAttachNotice(t('common.error'));
      return;
    }
    setMyGroups((prev) => prev.filter((g) => g.id !== groupId));
    if (activeGroup?.id === groupId) backToConversations();
    refreshConversations();
  }

  // ---- Edit-group modal (owner-only) -----------------------------------
  function openManageGroup(g: ChatGroup) {
    setOpenMenuId(null);
    setManageGroup(g);
    setManageName(g.name);
    setManagePhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setManageNotice(null);
    setManageBusy(false);
    setManageAddUserId('');
    setManageRemovingId(null);
    setManageMembers([]);
    setManageMembersLoading(true);
    // Członkowie + lista znajomych idą równolegle — panel ma być gotowy od razu.
    Promise.all([loadGroupMembers(g.id), loadFriendsOverview()]).then(
      ([members, overview]) => {
        setManageMembers(members);
        setFriends(overview.friends);
        setManageMembersLoading(false);
      }
    );
  }

  function closeManageGroup() {
    setManagePhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setManageGroup(null);
    setManageName('');
    setManageNotice(null);
    setManageBusy(false);
    setManageMembers([]);
    setManageMembersLoading(false);
    setManageAddUserId('');
    setManageRemovingId(null);
  }

  function setGroupMemberCount(groupId: string, count: number) {
    setMyGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, member_count: count } : g
      )
    );
    setActiveGroup((prev) =>
      prev && prev.id === groupId ? { ...prev, member_count: count } : prev
    );
  }

  function onPickGroupPhoto(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setManageNotice(t('social.notImage'));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setManageNotice(t('social.imageTooLarge'));
      return;
    }
    setManageNotice(null);
    setManagePhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return { file, previewUrl: URL.createObjectURL(file) };
    });
  }

  async function submitManageGroup() {
    if (!manageGroup) return;
    const name = manageName.trim();
    if (!name) return;

    setManageBusy(true);
    setManageNotice(null);

    let avatarDataUrl: string | undefined;
    if (managePhoto) {
      try {
        // Zdjęcie grupy trafia do `chat_groups.avatar_url` jako data URL,
        // tak jak `image_data` w wiadomościach — bez osobnego bucketa.
        avatarDataUrl = await fileToResizedDataUrl(
          managePhoto.file,
          512,
          0.85
        );
      } catch {
        setManageNotice(t('social.sendImageError'));
        setManageBusy(false);
        return;
      }
    }

    const ok = await updateGroupMeta(manageGroup.id, {
      name,
      avatar_url: avatarDataUrl,
    });
    setManageBusy(false);

    if (!ok) {
      setManageNotice(t('common.error'));
      return;
    }

    // Lokalny patch — nie czekamy na kolejny polling.
    setMyGroups((prev) =>
      prev.map((g) =>
        g.id === manageGroup.id
          ? {
              ...g,
              name,
              avatar_url:
                avatarDataUrl !== undefined ? avatarDataUrl : g.avatar_url,
            }
          : g
      )
    );
    setActiveGroup((prev) =>
      prev && prev.id === manageGroup.id
        ? {
            ...prev,
            name,
            avatar_url:
              avatarDataUrl !== undefined ? avatarDataUrl : prev.avatar_url,
          }
        : prev
    );

    closeManageGroup();
  }

  async function handleRemoveMember(
    userId: string,
    displayName: string | null
  ) {
    if (!manageGroup) return;
    if (manageRemovingId) return;
    const name = displayName?.trim() || t('common.artist');
    if (!window.confirm(t('chat.group.removeMemberConfirm', { name }))) {
      return;
    }

    setManageRemovingId(userId);
    const ok = await removeGroupMember(manageGroup.id, userId);
    setManageRemovingId(null);

    if (!ok) {
      setManageNotice(t('chat.group.removeMemberError'));
      return;
    }

    const next = manageMembers.filter((m) => m.user_id !== userId);
    setManageMembers(next);
    setGroupMemberCount(manageGroup.id, next.length);
  }

  async function handleAddMember() {
    if (!manageGroup) return;
    if (!manageAddUserId || manageBusy) return;
    if (manageMembers.some((m) => m.user_id === manageAddUserId)) return;

    const friend = friends.find((f) => f.id === manageAddUserId);
    if (!friend) return;

    setManageBusy(true);
    const ok = await addGroupMember(manageGroup.id, manageAddUserId);
    setManageBusy(false);

    if (!ok) {
      setManageNotice(t('chat.group.addMemberError'));
      return;
    }

    const next: ChatGroupMember[] = [
      ...manageMembers,
      {
        group_id: manageGroup.id,
        user_id: friend.id,
        role: 'member',
        joined_at: new Date().toISOString(),
        user: friend,
      },
    ];
    setManageMembers(next);
    setManageAddUserId('');
    setManageNotice(t('chat.group.addMemberSuccess'));
    setGroupMemberCount(manageGroup.id, next.length);
  }

  async function handleDeleteGroup() {
    if (!manageGroup) return;
    if (manageBusy) return;
    if (
      !window.confirm(
        t('chat.group.deleteConfirm', { name: manageGroup.name })
      )
    ) {
      return;
    }

    const groupId = manageGroup.id;
    setManageBusy(true);
    const ok = await deleteGroup(groupId);
    setManageBusy(false);

    if (!ok) {
      setManageNotice(t('chat.group.deleteError'));
      return;
    }

    setMyGroups((prev) => prev.filter((g) => g.id !== groupId));
    if (activeGroup?.id === groupId) {
      backToConversations();
    }
    closeManageGroup();
  }

  // ---- Notifications: friends + groups ---------------------------------
  async function handleFriendAction(
    actorId: string,
    action: 'accept' | 'decline'
  ) {
    setFriendBusyId(actorId);
    const ok = await sendFriendAction(actorId, action);
    if (ok) {
      await refreshNotifications();
      await refreshConversations();
    }
    setFriendBusyId(null);
  }

  async function handleAcceptGroupInvite(inviteId: string) {
    setGroupBusyId(inviteId);
    const ok = await acceptGroupInvite(inviteId);
    if (ok) {
      await refreshGroupInvites();
      await refreshConversations();
    } else {
      setAttachNotice(t('social.groupInviteActionError'));
    }
    setGroupBusyId(null);
  }

  async function handleDeclineGroupInvite(inviteId: string) {
    setGroupBusyId(inviteId);
    await declineGroupInvite(inviteId);
    await refreshGroupInvites();
    setGroupBusyId(null);
  }

  // ---- New-group modal -------------------------------------------------
  async function openNewGroupModal() {
    setShowNewGroup(true);
    setNewGroupName('');
    setNewGroupMembers(new Set());
    setAttachNotice(null);
    const overview = await loadFriendsOverview();
    setFriends(overview.friends);
  }

  function closeNewGroupModal() {
    setShowNewGroup(false);
    setNewGroupName('');
    setNewGroupMembers(new Set());
    setNewGroupBusy(false);
  }

  async function submitNewGroup() {
    const name = newGroupName.trim();
    if (!name) return;
    if (newGroupMembers.size > GROUP_MAX_MEMBERS - 1) return;
    setNewGroupBusy(true);
    const created = await createGroup({
      name,
      memberIds: Array.from(newGroupMembers),
    });
    setNewGroupBusy(false);
    if (!created) {
      setAttachNotice(t('chat.group.createError'));
      return;
    }
    closeNewGroupModal();
    await refreshConversations();
  }

  function toggleNewGroupMember(id: string) {
    setNewGroupMembers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < GROUP_MAX_MEMBERS - 1) {
        next.add(id);
      }
      return next;
    });
  }

  // ---- Render helpers -------------------------------------------------
  const inThread = !!activeUser || !!activeGroup;

  return (
    <>
      {/*
        Dwa przyciski w headerze — styl „stempel" zamiast pigułki:
          • `rounded-[5px]` — kwadrat z lekkim zaokrągleniem zamiast pełnego
            okręgu. Wizualnie lżejsze i mniej „app store"-owe,
          • `border-line/50 bg-surface/40` — ramka cieńsza i mniej kryjąca;
            ikona nie ucieka w tło, ale też nie krzyczy jak kafelek,
          • < sm  — h-7/w-7, liczniki h-3 i `text-[8px]`,
          • ≥ sm  — h-8/w-8 i liczniki h-3.5.
        Dzięki temu na telefonie oba mieszczą się obok `StatusBadge`,
        awatara i wylogowania w jednej linii (patrz nav.tsx).

        Licznik ma teraz `ring-2 ring-canvas` — efekt wybitej pieczątki:
        mała pigmentowa kropka odcina się od tła przycisku tak, jakby
        była wycięta w papierze, zamiast rozlewać się z podłożem.
      */}
      <button
        type="button"
        onClick={openNotifications}
        aria-label={t('a11y.notifications')}
        title={t('a11y.notifications')}
        className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-line/50 bg-surface/40 text-ink-muted transition hover:border-primary/40 hover:bg-surface-2 hover:text-ink sm:h-8 sm:w-8"
      >
        <Bell size={14} strokeWidth={1.75} />
        {unreadTotal > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 flex h-3 min-w-3 items-center justify-center rounded-full px-0.5 font-mono text-[8px] leading-none text-white ring-2 ring-canvas sm:h-3.5 sm:min-w-3.5 sm:text-[9px]"
            style={{ background: 'var(--c-accent)' }}
          >
            {unreadTotal > 9 ? '9+' : unreadTotal}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={toggleChat}
        aria-label={t('a11y.messages')}
        title={t('a11y.messages')}
        className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border border-line/50 bg-surface/40 text-ink-muted transition hover:border-primary/40 hover:bg-surface-2 hover:text-ink sm:h-8 sm:w-8"
      >
        <MessageSquare size={14} strokeWidth={1.75} />
        {unreadMessages > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 flex h-3 min-w-3 items-center justify-center rounded-full px-0.5 font-mono text-[8px] leading-none text-white ring-2 ring-canvas sm:h-3.5 sm:min-w-3.5 sm:text-[9px]"
            style={{ background: 'var(--c-primary)' }}
          >
            {unreadMessages > 9 ? '9+' : unreadMessages}
          </span>
        )}
      </button>

      {mounted && toast &&
        createPortal(
          <button
            type="button"
            onClick={openNotifications}
            className="fixed right-3 top-16 z-[80] w-[17rem] rounded-2xl border border-line bg-surface p-3 text-left ink-shadow-lg transition hover:border-primary/40"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 text-primary">
                <Bell size={14} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-xs leading-relaxed text-ink">
                  {describeNotification(toast, t)}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/70">
                  {timeAgo(toast.created_at, language)}
                </p>
              </div>
            </div>
          </button>,
          document.body
        )}

      {/* ---------- Notifications panel ---------- */}
      {mounted && notifOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex justify-end">
            <button
              type="button"
              aria-label={t('a11y.closeNotifications')}
              onClick={() => setNotifOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <aside className="relative flex h-full w-full max-w-sm flex-col border-l border-line bg-canvas ink-shadow-lg">
              {/*
                Nagłówek: hairline zamiast `border-b border-line` — kreska
                wygasza się ku krawędziom (analogicznie do headera i dolnego
                paska w nav.tsx po Segmentcie 2). `relative` na headerze
                jest po to, żeby absolutnie pozycjonowana kreska siedziała
                na dolnej krawędzi CAŁEGO pasa, a nie wewnętrznej zawartości.
              */}
              <header className="relative flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-muted">
                    {t('social.notifications')}
                  </p>
                  <p className="font-serif text-lg text-ink">
                    {t('social.notificationsTitle')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label={t('a11y.close')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                >
                  <X size={14} strokeWidth={2} />
                </button>
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent, var(--c-line) 15%, var(--c-line) 85%, transparent)',
                  }}
                />
              </header>

              <div className="flex-1 overflow-y-auto p-3">
                {groupInvites.length > 0 && (
                  <section className="mb-3 space-y-2">
                    <p className="px-1 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
                      {t('chat.group.members')}·invite
                    </p>
                    {groupInvites.map((inv) => {
                      const who =
                        inv.inviter?.display_name?.trim() ||
                        t('common.artist');
                      const groupName = inv.group?.name ?? '—';
                      const busy = groupBusyId === inv.id;
                      return (
                        <div
                          key={inv.id}
                          className="rounded-2xl border border-line bg-surface-2/40 p-3"
                        >
                          <div className="flex items-start gap-2.5">
                            <Avatar actor={inv.inviter ?? null} />
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-xs leading-relaxed text-ink">
                                {t('social.notifGroupInvite', {
                                  who,
                                  group: groupName,
                                })}
                              </p>
                              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/70">
                                {timeAgo(inv.created_at, language)}
                              </p>
                              <div className="flex gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAcceptGroupInvite(inv.id)
                                  }
                                  disabled={busy}
                                  className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                                >
                                  {busy ? (
                                    <Loader2
                                      size={11}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Check size={11} strokeWidth={2.5} />
                                  )}
                                  {t('social.acceptGroupInvite')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeclineGroupInvite(inv.id)
                                  }
                                  disabled={busy}
                                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/70 px-2.5 py-1 text-[11px] text-ink transition hover:bg-surface-2 disabled:opacity-40"
                                >
                                  <X size={11} strokeWidth={2} />
                                  {t('social.declineGroupInvite')}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </section>
                )}

                {notifications.length === 0 && groupInvites.length === 0 ? (
                  <p className="p-3 text-sm text-ink-muted">
                    {t('social.noNotifications')}
                  </p>
                ) : notifications.length > 0 ? (
                  <ul className="space-y-2">
                    {notifications.map((n) => {
                      const actor = n.actor;
                      const postTarget = n.post_id ? `/p/${n.post_id}` : null;
                      return (
                        <li
                          key={n.id}
                          className="rounded-2xl border border-line bg-surface-2/40 p-3"
                        >
                          <div className="flex items-start gap-2.5">
                            <Avatar actor={actor} />
                            <div className="min-w-0 flex-1 space-y-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (n.post_id) openPost(n.post_id);
                                }}
                                disabled={!postTarget}
                                title={
                                  postTarget
                                    ? t('social.openPost')
                                    : undefined
                                }
                                className={[
                                  'block w-full rounded-lg text-left transition',
                                  postTarget
                                    ? 'cursor-pointer hover:opacity-70'
                                    : 'cursor-default',
                                ].join(' ')}
                              >
                                <span
                                  className={[
                                    'block text-xs leading-relaxed',
                                    n.read_at ? 'text-ink-muted' : 'text-ink',
                                  ].join(' ')}
                                >
                                  {describeNotification(n, t)}
                                </span>
                                <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/70">
                                  {timeAgo(n.created_at, language)}
                                </span>
                              </button>

                              {n.type === 'friend_request' && actor && (
                                <div className="flex gap-1.5 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleFriendAction(actor.id, 'accept')
                                    }
                                    disabled={friendBusyId === actor.id}
                                    className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                                  >
                                    {friendBusyId === actor.id ? (
                                      <Loader2
                                        size={11}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <Check size={11} strokeWidth={2.5} />
                                    )}
                                    {t('social.accept')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleFriendAction(actor.id, 'decline')
                                    }
                                    disabled={friendBusyId === actor.id}
                                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/70 px-2.5 py-1 text-[11px] text-ink transition hover:bg-surface-2 disabled:opacity-40"
                                  >
                                    <X size={11} strokeWidth={2} />
                                    {t('social.decline')}
                                  </button>
                                </div>
                              )}

                              {n.type === 'message' && actor && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifOpen(false);
                                    setChatOpen(true);
                                    setActiveGroup(null);
                                    setGroupThread([]);
                                    setActiveUser(actor);
                                  }}
                                  className="text-[11px] text-primary hover:underline"
                                >
                                  {t('social.openChat')}
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </aside>
          </div>,
          document.body
        )}

      {/* ---------- Chat panel ---------- */}
      {mounted && chatOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex justify-end">
            <button
              type="button"
              aria-label={t('a11y.closeMessages')}
              onClick={() => setChatOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <aside className="relative flex h-full w-full max-w-md flex-col border-l border-line bg-canvas ink-shadow-lg">
              {/*
                Nagłówek czatu — hairline zamiast `border-b border-line`,
                ten sam wzorzec co w panelu powiadomień i nagłówkach
                w nav.tsx. `relative` na headerze pozwala przykleić kreskę
                do jego dolnej krawędzi.
              */}
              <header className="relative flex items-center justify-between gap-2 px-4 py-3">
                {inThread ? (
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={backToConversations}
                      aria-label={t('a11y.backToList')}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                    >
                      <ChevronLeft size={15} strokeWidth={2} />
                    </button>
                    {activeUser ? (
                      <Link
                        href={`/u/${activeUser.id}`}
                        onClick={() => setChatOpen(false)}
                        aria-label={t('a11y.profile')}
                        title={t('a11y.profile')}
                        className="flex min-w-0 items-center gap-2 rounded-xl px-1 py-0.5 transition hover:bg-surface-2/60"
                      >
                        <Avatar actor={activeUser} />
                        <div className="min-w-0">
                          <p className="truncate text-sm text-ink">
                            {activeUser.display_name ?? t('common.artist')}
                          </p>
                          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                            {t('social.conversation')}
                          </p>
                        </div>
                      </Link>
                    ) : activeGroup ? (
                      <div className="flex min-w-0 items-center gap-2 px-1 py-0.5">
                        <GroupAvatar url={activeGroup.avatar_url} />
                        <div className="min-w-0">
                          <p className="truncate text-sm text-ink">
                            {activeGroup.name}
                          </p>
                          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                            {t('chat.group.memberCount', {
                              n: activeGroup.member_count ?? 1,
                            })}
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-muted">
                      {t('social.messages')}
                    </p>
                    <p className="font-serif text-lg text-ink">
                      {t('social.conversations')}
                    </p>
                  </div>
                )}
                <div className="flex shrink-0 items-center gap-1">
                  {activeGroup && activeGroup.my_role === 'owner' && (
                    <button
                      type="button"
                      onClick={() => openManageGroup(activeGroup)}
                      aria-label={t('chat.group.editTitle')}
                      title={t('chat.group.editTitle')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                    >
                      <Pencil size={12} strokeWidth={2} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setChatOpen(false)}
                    aria-label={t('a11y.close')}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                  >
                    <X size={14} strokeWidth={2} />
                  </button>
                </div>
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent, var(--c-line) 15%, var(--c-line) 85%, transparent)',
                  }}
                />
              </header>

              {/* ----- LISTA ROZMÓW / GRUP ----- */}
              {!inThread && (
                <div className="flex-1 overflow-y-auto p-3">
                  <button
                    type="button"
                    onClick={openNewGroupModal}
                    className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line bg-surface-2/40 px-3 py-2 text-xs text-ink-muted transition hover:border-primary/40 hover:text-ink"
                  >
                    <Plus size={12} strokeWidth={2} />
                    {t('chat.group.new')}
                  </button>

                  {myGroups.length === 0 &&
                  visibleConversations.length === 0 ? (
                    <p className="p-3 text-sm leading-relaxed text-ink-muted">
                      {t('social.noConversations')}
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {myGroups.map((g) => {
                        const open = openMenuId === `g:${g.id}`;
                        return (
                          <li key={`g:${g.id}`} className="relative">
                            <div className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-surface-2">
                              <button
                                type="button"
                                onClick={() => openGroupThread(g)}
                                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                              >
                                <GroupAvatar url={g.avatar_url} size={36} />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm text-ink">
                                    {g.name}
                                  </p>
                                  <p className="truncate text-xs text-ink-muted">
                                    {t('chat.group.memberCount', {
                                      n: g.member_count ?? 1,
                                    })}
                                  </p>
                                </div>
                              </button>
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(
                                      open ? null : `g:${g.id}`
                                    );
                                  }}
                                  aria-label={t('postCard.menuAria')}
                                  title={t('postCard.menuAria')}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                                >
                                  <MoreVertical
                                    size={14}
                                    strokeWidth={1.75}
                                  />
                                </button>
                                {open && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-xl border border-line bg-surface ink-shadow-lg"
                                  >
                                    {g.my_role === 'owner' && (
                                      <button
                                        type="button"
                                        onClick={() => openManageGroup(g)}
                                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink transition hover:bg-surface-2"
                                      >
                                        <Pencil size={12} strokeWidth={2} />
                                        {t('chat.group.edit')}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleLeaveGroup(g.id)}
                                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink transition hover:bg-surface-2"
                                    >
                                      <Trash2 size={12} strokeWidth={2} />
                                      {t('chat.group.leave')}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}

                      {visibleConversations.map((c) => {
                        const open = openMenuId === `u:${c.user.id}`;
                        return (
                          <li key={`u:${c.user.id}`} className="relative">
                            <div className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-surface-2">
                              <button
                                type="button"
                                onClick={() => openUserThread(c.user)}
                                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                              >
                                <Avatar actor={c.user} size={36} />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm text-ink">
                                    {c.user.display_name ??
                                      t('common.artist')}
                                  </p>
                                  <p className="truncate text-xs text-ink-muted">
                                    {c.lastMessage.trim()
                                      ? c.lastMessage
                                      : c.lastHasImage
                                      ? `📷 ${t('social.photoPreview')}`
                                      : ''}
                                  </p>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-1">
                                  <span className="font-mono text-[10px] text-ink-muted">
                                    {timeAgo(c.lastAt, language)}
                                  </span>
                                  {/*
                                    Licznik nieprzeczytanych — kontur zamiast
                                    pełnego wypełnienia `bg-primary`. Czyta
                                    się jak adnotacja piórem („+3") zamiast
                                    jak badge z frameworka UI.
                                  */}
                                  {c.unread > 0 && (
                                    <span className="rounded-full border border-primary/50 px-1.5 font-mono text-[10px] leading-4 text-primary">
                                      {c.unread}
                                    </span>
                                  )}
                                </div>
                              </button>
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(
                                      open ? null : `u:${c.user.id}`
                                    );
                                  }}
                                  aria-label={t('postCard.menuAria')}
                                  title={t('postCard.menuAria')}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                                >
                                  <MoreVertical
                                    size={14}
                                    strokeWidth={1.75}
                                  />
                                </button>
                                {open && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-xl border border-line bg-surface ink-shadow-lg"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteConversation(c.user.id)
                                      }
                                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-ink transition hover:bg-surface-2"
                                    >
                                      <Trash2 size={12} strokeWidth={2} />
                                      {t('chat.deleteChat')}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* ----- WĄTEK 1:1 ----- */}
              {activeUser && (
                <>
                  <div
                    ref={threadRef}
                    className="flex-1 space-y-2 overflow-y-auto p-3"
                  >
                    {threadError && (
                      <p className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs leading-relaxed text-ink">
                        {t('common.error')}
                      </p>
                    )}
                    {threadLoading && !threadError && thread.length === 0 && (
                      <p className="text-sm text-ink-muted">
                        {t('social.loadingThread')}
                      </p>
                    )}
                    {!threadLoading &&
                      !threadError &&
                      thread.length === 0 && (
                        <p className="text-sm text-ink-muted">
                          {t('social.emptyThread')}
                        </p>
                      )}
                    {thread.map((m) => {
                      const mine = m.sender_id === user.id;
                      const isLiking = likingIds.has(m.id);
                      const from: SocialActor | null = mine
                        ? {
                            id: user.id,
                            display_name:
                              user.email?.split('@')[0] ?? null,
                            avatar_url: null,
                          }
                        : activeUser;
                      return (
                        <div
                          key={m.id}
                          className={[
                            'flex flex-col gap-0.5',
                            mine ? 'items-end' : 'items-start',
                          ].join(' ')}
                        >
                          <div
                            className={[
                              'flex max-w-[85%] items-end gap-1.5',
                              mine ? 'flex-row-reverse' : 'flex-row',
                            ].join(' ')}
                          >
                            <Avatar actor={from} size={22} />
                            <div
                              className={[
                                'group relative overflow-hidden rounded-2xl text-sm',
                                mine
                                  ? 'bg-primary text-white'
                                  : 'bg-surface-2 text-ink',
                              ].join(' ')}
                            >
                              {m.image_data && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={m.image_data}
                                  alt=""
                                  loading="lazy"
                                  decoding="async"
                                  className="max-h-64 w-full object-cover"
                                />
                              )}
                              {m.content && (
                                <p
                                  className={[
                                    'whitespace-pre-wrap break-words',
                                    m.image_data
                                      ? 'px-3 pb-1 pt-1.5'
                                      : 'px-3 py-2',
                                  ].join(' ')}
                                >
                                  {m.content}
                                </p>
                              )}
                              <p
                                className={[
                                  'px-3 pb-1.5 font-mono text-[9px]',
                                  mine
                                    ? 'text-white/70'
                                    : 'text-ink-muted/70',
                                ].join(' ')}
                              >
                                {timeAgo(m.created_at, language)}
                              </p>
                              {mine && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleHideMessage1to1(m.id)
                                  }
                                  aria-label={t('chat.deleteMessage')}
                                  title={t('chat.deleteMessage')}
                                  className="absolute right-1 top-1 rounded-full bg-black/40 p-1 text-white opacity-0 transition hover:bg-black/60 group-hover:opacity-100"
                                >
                                  <Trash2 size={10} strokeWidth={2.5} />
                                </button>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleLikeMessage(m.id)}
                            disabled={isLiking}
                            aria-pressed={m.liked_by_me}
                            aria-label={
                              m.liked_by_me
                                ? t('social.unlikeMessage')
                                : t('social.likeMessage')
                            }
                            title={
                              m.liked_by_me
                                ? t('social.unlikeMessage')
                                : t('social.likeMessage')
                            }
                            className={[
                              'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] transition disabled:opacity-40',
                              m.liked_by_me
                                ? 'text-accent'
                                : 'text-ink-muted hover:text-accent',
                            ].join(' ')}
                          >
                            <Heart
                              size={11}
                              strokeWidth={m.liked_by_me ? 0 : 1.75}
                              fill={m.liked_by_me ? 'currentColor' : 'none'}
                            />
                            {m.like_count > 0 && (
                              <span className="font-mono">
                                {m.like_count}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/*
                    Composer 1:1. `border-t border-line` zastąpione hairline
                    (gradient + wygaszenie na krawędziach). Kreska siedzi na
                    `top-0` wewnątrz formularza — dolna krawędź wątku ją
                    „podcina" od góry, więc nie koliduje ze scrollbarem.
                  */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitMessage();
                    }}
                    className="relative p-2"
                  >
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 top-0 h-px"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, var(--c-line) 15%, var(--c-line) 85%, transparent)',
                      }}
                    />
                    {attachment && (
                      <div className="mb-2 flex items-start gap-2">
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={attachment.previewUrl}
                            alt=""
                            className="h-16 w-16 rounded-xl border border-line object-cover"
                          />
                          <button
                            type="button"
                            onClick={clearAttachment}
                            aria-label={t('social.removeImage')}
                            title={t('social.removeImage')}
                            className="absolute -right-1 -top-1 rounded-full bg-canvas/90 p-1 text-ink-muted transition hover:text-accent"
                          >
                            <X size={10} strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>
                    )}

                    {attachNotice && (
                      <p className="mb-1 px-1 text-[11px] text-accent">
                        {attachNotice}
                      </p>
                    )}

                    {showEmoji && (
                      <div className="mb-2 rounded-2xl border border-line bg-surface-2/40 p-2">
                        <EmojiPicker onPick={onEmojiPick} />
                      </div>
                    )}

                    <div className="flex items-end gap-1">
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        id="social-hub-file"
                        onChange={(e) => onPickFile(e.target.files)}
                      />
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            document
                              .getElementById('social-hub-file')
                              ?.click()
                          }
                          aria-label={t('social.attachImage')}
                          title={t('social.attachImage')}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:border-primary/40 hover:text-primary"
                        >
                          <ImagePlus size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCamera(true)}
                          aria-label={t('chat.takePhoto')}
                          title={t('chat.takePhoto')}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:border-primary/40 hover:text-primary"
                        >
                          <Camera size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowEmoji((v) => !v)}
                          aria-label={t('chat.emoji')}
                          title={t('chat.emoji')}
                          aria-pressed={showEmoji}
                          className={[
                            'inline-flex h-9 w-9 items-center justify-center rounded-full border transition',
                            showEmoji
                              ? 'border-primary/50 bg-primary/10 text-primary'
                              : 'border-line bg-surface-2/60 text-ink-muted hover:border-primary/40 hover:text-primary',
                          ].join(' ')}
                        >
                          <Smile size={15} strokeWidth={1.75} />
                        </button>
                      </div>

                      <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            submitMessage();
                          }
                        }}
                        rows={1}
                        placeholder={t('social.placeholder')}
                        className="min-h-[40px] min-w-0 flex-1 resize-none rounded-2xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                      />
                      <button
                        type="submit"
                        disabled={
                          sendBusy || (!input.trim() && !attachment)
                        }
                        aria-label={t('a11y.send')}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90 disabled:opacity-40"
                      >
                        {sendBusy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Send size={14} strokeWidth={2} />
                        )}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {/* ----- WĄTEK GRUPOWY ----- */}
              {activeGroup && (
                <>
                  <div
                    ref={threadRef}
                    className="flex-1 space-y-2 overflow-y-auto p-3"
                  >
                    {groupThreadError && (
                      <p className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs leading-relaxed text-ink">
                        {t('common.error')}
                      </p>
                    )}
                    {groupThreadLoading &&
                      !groupThreadError &&
                      groupThread.length === 0 && (
                        <p className="text-sm text-ink-muted">
                          {t('social.loadingThread')}
                        </p>
                      )}
                    {!groupThreadLoading &&
                      !groupThreadError &&
                      groupThread.length === 0 && (
                        <p className="text-sm text-ink-muted">
                          {t('social.emptyThread')}
                        </p>
                      )}
                    {groupThread.map((m) => {
                      const mine = m.sender_id === user.id;
                      const deleted = !!m.deleted_at;
                      return (
                        <div
                          key={m.id}
                          className={[
                            'flex flex-col gap-0.5',
                            mine ? 'items-end' : 'items-start',
                          ].join(' ')}
                        >
                          <div
                            className={[
                              'flex max-w-[85%] items-end gap-1.5',
                              mine ? 'flex-row-reverse' : 'flex-row',
                            ].join(' ')}
                          >
                            <Avatar actor={m.sender} size={22} />
                            <div className="min-w-0">
                              {!mine && (
                                <p className="mb-0.5 px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-muted">
                                  {m.sender?.display_name ??
                                    t('common.artist')}
                                </p>
                              )}
                              <div
                                className={[
                                  'group relative overflow-hidden rounded-2xl text-sm',
                                  mine
                                    ? 'bg-primary text-white'
                                    : 'bg-surface-2 text-ink',
                                ].join(' ')}
                              >
                                {deleted ? (
                                  <p className="px-3 py-2 text-xs italic opacity-70">
                                    {t('chat.messageDeletedForEveryone')}
                                  </p>
                                ) : (
                                  <>
                                    {m.image_data && (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        src={m.image_data}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        className="max-h-64 w-full object-cover"
                                      />
                                    )}
                                    {m.content && (
                                      <p
                                        className={[
                                          'whitespace-pre-wrap break-words',
                                          m.image_data
                                            ? 'px-3 pb-1 pt-1.5'
                                            : 'px-3 py-2',
                                        ].join(' ')}
                                      >
                                        {m.content}
                                      </p>
                                    )}
                                  </>
                                )}
                                <p
                                  className={[
                                    'px-3 pb-1.5 font-mono text-[9px]',
                                    mine
                                      ? 'text-white/70'
                                      : 'text-ink-muted/70',
                                  ].join(' ')}
                                >
                                  {timeAgo(m.created_at, language)}
                                </p>
                                {mine && !deleted && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteGroupMessage(m.id)
                                    }
                                    aria-label={t('chat.deleteMessage')}
                                    title={t('chat.deleteMessage')}
                                    className="absolute right-1 top-1 rounded-full bg-black/40 p-1 text-white opacity-0 transition hover:bg-black/60 group-hover:opacity-100"
                                  >
                                    <Trash2
                                      size={10}
                                      strokeWidth={2.5}
                                    />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Composer grupowy — ten sam hairline co w 1:1. */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitMessage();
                    }}
                    className="relative p-2"
                  >
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 top-0 h-px"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, var(--c-line) 15%, var(--c-line) 85%, transparent)',
                      }}
                    />
                    {attachment && (
                      <div className="mb-2 flex items-start gap-2">
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={attachment.previewUrl}
                            alt=""
                            className="h-16 w-16 rounded-xl border border-line object-cover"
                          />
                          <button
                            type="button"
                            onClick={clearAttachment}
                            aria-label={t('social.removeImage')}
                            title={t('social.removeImage')}
                            className="absolute -right-1 -top-1 rounded-full bg-canvas/90 p-1 text-ink-muted transition hover:text-accent"
                          >
                            <X size={10} strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>
                    )}

                    {attachNotice && (
                      <p className="mb-1 px-1 text-[11px] text-accent">
                        {attachNotice}
                      </p>
                    )}

                    {showEmoji && (
                      <div className="mb-2 rounded-2xl border border-line bg-surface-2/40 p-2">
                        <EmojiPicker onPick={onEmojiPick} />
                      </div>
                    )}

                    <div className="flex items-end gap-1">
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        id="social-hub-group-file"
                        onChange={(e) => onPickFile(e.target.files)}
                      />
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            document
                              .getElementById('social-hub-group-file')
                              ?.click()
                          }
                          aria-label={t('social.attachImage')}
                          title={t('social.attachImage')}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:border-primary/40 hover:text-primary"
                        >
                          <ImagePlus size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCamera(true)}
                          aria-label={t('chat.takePhoto')}
                          title={t('chat.takePhoto')}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:border-primary/40 hover:text-primary"
                        >
                          <Camera size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowEmoji((v) => !v)}
                          aria-label={t('chat.emoji')}
                          title={t('chat.emoji')}
                          aria-pressed={showEmoji}
                          className={[
                            'inline-flex h-9 w-9 items-center justify-center rounded-full border transition',
                            showEmoji
                              ? 'border-primary/50 bg-primary/10 text-primary'
                              : 'border-line bg-surface-2/60 text-ink-muted hover:border-primary/40 hover:text-primary',
                          ].join(' ')}
                        >
                          <Smile size={15} strokeWidth={1.75} />
                        </button>
                      </div>

                      <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            submitMessage();
                          }
                        }}
                        rows={1}
                        placeholder={t('social.placeholder')}
                        className="min-h-[40px] min-w-0 flex-1 resize-none rounded-2xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                      />
                      <button
                        type="submit"
                        disabled={
                          sendBusy || (!input.trim() && !attachment)
                        }
                        aria-label={t('a11y.send')}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90 disabled:opacity-40"
                      >
                        {sendBusy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Send size={14} strokeWidth={2} />
                        )}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </aside>
          </div>,
          document.body
        )}

      {/* ---------- Edit-group modal (owner-only) ---------- */}
      {mounted && manageGroup &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center px-4">
            <button
              type="button"
              aria-label={t('common.close')}
              onClick={closeManageGroup}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-canvas p-4 ink-shadow-lg">
              <header className="mb-3 flex items-center justify-between">
                <p className="font-serif text-lg text-ink">
                  {t('chat.group.editTitle')}
                </p>
                <button
                  type="button"
                  onClick={closeManageGroup}
                  aria-label={t('common.close')}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line text-ink-muted transition hover:text-ink"
                >
                  <X size={12} strokeWidth={2} />
                </button>
              </header>

              <div className="mb-3 flex items-center gap-3">
                <GroupAvatar
                  url={managePhoto?.previewUrl ?? manageGroup.avatar_url}
                  size={56}
                />
                <div className="flex flex-col items-start gap-1">
                  <input
                    ref={manageFileRef}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      onPickGroupPhoto(e.target.files);
                      if (manageFileRef.current) {
                        manageFileRef.current.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => manageFileRef.current?.click()}
                    disabled={manageBusy}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2/60 px-2.5 py-1 text-[11px] text-ink transition hover:bg-surface-2 disabled:opacity-40"
                  >
                    <ImagePlus size={11} strokeWidth={2} />
                    {t('chat.group.changePhoto')}
                  </button>
                </div>
              </div>

              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                {t('chat.group.name')}
              </label>
              <input
                type="text"
                value={manageName}
                onChange={(e) => setManageName(e.target.value)}
                placeholder={t('chat.group.namePlaceholder')}
                maxLength={60}
                className="mb-3 w-full rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
              />

              {/* ----- Członkowie: podgląd + usuwanie ----- */}
              <div className="mb-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                    {t('chat.group.members')}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {t('chat.group.capacity', {
                      n: manageMembers.length,
                      max: GROUP_MAX_MEMBERS,
                    })}
                  </span>
                </div>

                <div className="max-h-40 overflow-y-auto rounded-xl border border-line bg-surface-2/40">
                  {manageMembersLoading ? (
                    <p className="p-3 text-xs text-ink-muted">
                      {t('common.loading')}
                    </p>
                  ) : manageMembers.length === 0 ? (
                    <p className="p-3 text-xs text-ink-muted">
                      {t('common.noResults')}
                    </p>
                  ) : (
                    <ul>
                      {manageMembers.map((m) => {
                        const removing = manageRemovingId === m.user_id;
                        const canRemove =
                          m.role !== 'owner' && m.user_id !== user.id;
                        return (
                          <li
                            key={m.user_id}
                            className="flex items-center gap-2 border-b border-line/40 px-2 py-1.5 last:border-b-0"
                          >
                            <Avatar actor={m.user} size={24} />
                            <span className="min-w-0 flex-1 truncate text-xs text-ink">
                              {m.user?.display_name ?? t('common.artist')}
                            </span>
                            {m.role === 'owner' && (
                              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-primary">
                                {t('chat.group.founder')}
                              </span>
                            )}
                            {canRemove && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveMember(
                                    m.user_id,
                                    m.user?.display_name ?? null
                                  )
                                }
                                disabled={removing}
                                aria-label={t('chat.group.removeMember')}
                                title={t('chat.group.removeMember')}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition hover:bg-accent/10 hover:text-accent disabled:opacity-40"
                              >
                                {removing ? (
                                  <Loader2
                                    size={11}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <X size={11} strokeWidth={2.5} />
                                )}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* ----- Dodaj członka ----- */}
              <div className="mb-3">
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                  {t('chat.group.addMember')}
                </label>
                {manageAvailableFriends.length === 0 ? (
                  <p className="text-[11px] text-ink-muted">
                    {t('chat.group.addMemberEmpty')}
                  </p>
                ) : (
                  <div className="flex items-center gap-2">
                    <select
                      value={manageAddUserId}
                      onChange={(e) => setManageAddUserId(e.target.value)}
                      disabled={
                        manageBusy ||
                        manageMembers.length >= GROUP_MAX_MEMBERS
                      }
                      className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none focus:border-primary/60 disabled:opacity-40"
                    >
                      <option value="">
                        {t('chat.group.addMemberPlaceholder')}
                      </option>
                      {manageAvailableFriends.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.display_name ?? t('common.artist')}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddMember}
                      disabled={manageBusy || !manageAddUserId}
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40"
                    >
                      {manageBusy ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Plus size={11} strokeWidth={2.5} />
                      )}
                      {t('chat.group.addMember')}
                    </button>
                  </div>
                )}
              </div>

              {manageNotice && (
                <p className="mb-2 text-[11px] text-accent">{manageNotice}</p>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleDeleteGroup}
                  disabled={manageBusy}
                  className="inline-flex items-center gap-1 rounded-full border border-accent/50 bg-accent/10 px-3 py-1.5 text-xs text-accent transition hover:bg-accent/20 disabled:opacity-40"
                >
                  <Trash2 size={11} strokeWidth={2} />
                  {t('chat.group.delete')}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeManageGroup}
                    className="rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={submitManageGroup}
                    disabled={manageBusy || !manageName.trim()}
                    className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                  >
                    {manageBusy && (
                      <Loader2 size={11} className="animate-spin" />
                    )}
                    {manageBusy ? t('common.saving') : t('common.save')}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ---------- New-group modal ---------- */}
      {mounted && showNewGroup &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center px-4">
            <button
              type="button"
              aria-label={t('common.close')}
              onClick={closeNewGroupModal}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <div className="relative w-full max-w-sm rounded-2xl border border-line bg-canvas p-4 ink-shadow-lg">
              <header className="mb-3 flex items-center justify-between">
                <p className="font-serif text-lg text-ink">
                  {t('chat.group.new')}
                </p>
                <button
                  type="button"
                  onClick={closeNewGroupModal}
                  aria-label={t('common.close')}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line text-ink-muted transition hover:text-ink"
                >
                  <X size={12} strokeWidth={2} />
                </button>
              </header>

              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                {t('chat.group.name')}
              </label>
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder={t('chat.group.namePlaceholder')}
                maxLength={60}
                className="mb-3 w-full rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
              />

              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                  {t('chat.group.members')}
                </span>
                <span className="font-mono text-[10px] text-ink-muted">
                  {t('chat.group.selectedCount', {
                    n: newGroupMembers.size,
                    max: GROUP_MAX_MEMBERS - 1,
                  })}
                </span>
              </div>

              <div className="mb-3 max-h-48 overflow-y-auto rounded-xl border border-line bg-surface-2/40">
                {friends.length === 0 ? (
                  <p className="p-3 text-xs text-ink-muted">
                    {t('friendsRail.empty')}
                  </p>
                ) : (
                  <ul>
                    {friends.map((f) => {
                      const checked = newGroupMembers.has(f.id);
                      const disabled =
                        !checked &&
                        newGroupMembers.size >= GROUP_MAX_MEMBERS - 1;
                      return (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => toggleNewGroupMember(f.id)}
                            disabled={disabled}
                            className={[
                              'flex w-full items-center gap-2 px-2 py-2 text-left text-sm transition',
                              disabled
                                ? 'cursor-not-allowed opacity-40'
                                : 'hover:bg-surface-2',
                            ].join(' ')}
                          >
                            <span
                              className={[
                                'flex h-4 w-4 items-center justify-center rounded border transition',
                                checked
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-line bg-surface/70 text-transparent',
                              ].join(' ')}
                            >
                              <Check size={10} strokeWidth={3} />
                            </span>
                            <Avatar actor={f} size={24} />
                            <span className="truncate text-ink">
                              {f.display_name ?? t('common.artist')}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {newGroupMembers.size >= GROUP_MAX_MEMBERS - 1 && (
                <p className="mb-2 text-[11px] text-accent">
                  {t('chat.group.maxMembers', {
                    max: GROUP_MAX_MEMBERS,
                  })}
                </p>
              )}

              {attachNotice && (
                <p className="mb-2 text-[11px] text-accent">
                  {attachNotice}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeNewGroupModal}
                  className="rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={submitNewGroup}
                  disabled={
                    newGroupBusy ||
                    !newGroupName.trim() ||
                    newGroupMembers.size === 0
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {newGroupBusy && (
                    <Loader2 size={11} className="animate-spin" />
                  )}
                  {newGroupBusy
                    ? t('chat.group.creating')
                    : t('chat.group.create')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ---------- Camera overlay ---------- */}
      {showCamera && (
        <CameraCapture
          onCapture={onCameraCapture}
          onClose={() => setShowCamera(false)}
        />
      )}
    </>
  );
}
