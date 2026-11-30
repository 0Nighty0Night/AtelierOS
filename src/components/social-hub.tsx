'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  ChevronLeft,
  Loader2,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { timeAgo } from '@/lib/community-client';
import {
  Conversation,
  DirectMessage,
  OPEN_CHAT_EVENT,
  SocialActor,
  SocialNotification,
  loadConversations,
  loadNotifications,
  loadThread,
  markAllNotificationsRead,
  sendFriendAction,
  sendMessage,
} from '@/lib/social-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

type TranslateFn = (
  key: TranslationKey,
  vars?: Record<string, string | number>
) => string;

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
        <img src={actor.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}

export function SocialHub() {
  const { user } = useSession();
  const router = useRouter();
  const { t, language } = useI18n();

  const [mounted, setMounted] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const [notifications, setNotifications] = useState<SocialNotification[]>([]);
  const [unreadNotif, setUnreadNotif] = useState(0);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [activeUser, setActiveUser] = useState<SocialActor | null>(null);
  const [thread, setThread] = useState<DirectMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [input, setInput] = useState('');
  const [sendBusy, setSendBusy] = useState(false);

  const [toast, setToast] = useState<SocialNotification | null>(null);
  const [friendBusyId, setFriendBusyId] = useState<string | null>(null);

  const seenRef = useRef<Set<string>>(new Set());
  const primedRef = useRef(false);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const refreshConversations = useCallback(async () => {
    const list = await loadConversations();
    setConversations(list);
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setConversations([]);
      setUnreadNotif(0);
      setActiveUser(null);
      setThread([]);
      setNotifOpen(false);
      setChatOpen(false);
      setToast(null);
      primedRef.current = false;
      seenRef.current.clear();
      return;
    }

    refreshNotifications();
    refreshConversations();

    const nTimer = setInterval(refreshNotifications, 15000);
    const cTimer = setInterval(refreshConversations, 25000);

    return () => {
      clearInterval(nTimer);
      clearInterval(cTimer);
    };
  }, [user?.id, refreshNotifications, refreshConversations]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string }>).detail;
      setNotifOpen(false);
      setToast(null);
      setChatOpen(true);
      if (detail?.userId) {
        const targetId = detail.userId;
        setActiveUser((prev) =>
          prev?.id === targetId
            ? prev
            : { id: targetId, display_name: null, avatar_url: null }
        );
      }
    };

    window.addEventListener(OPEN_CHAT_EVENT, handler);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, handler);
  }, []);

  useEffect(() => {
    if (!chatOpen || !activeUser?.id || !user) return;

    const targetId = activeUser.id;
    let cancelled = false;

    const load = async () => {
      const data = await loadThread(targetId);
      if (cancelled || !data) return;
      setThread(data.messages);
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

    setThreadLoading(true);
    load().finally(() => {
      if (!cancelled) setThreadLoading(false);
    });

    const timer = setInterval(load, 6000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [chatOpen, activeUser?.id, user?.id]);

  useEffect(() => {
    threadRef.current?.scrollTo({
      top: threadRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [thread, threadLoading]);

  if (!user) return null;

  const unreadMessages = conversations.reduce(
    (acc, c) => acc + c.unread,
    0
  );

  function openNotifications() {
    setChatOpen(false);
    setToast(null);
    setNotifOpen(true);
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
    setChatOpen((v) => !v);
  }

  async function submitMessage() {
    const text = input.trim();
    if (!text || !activeUser || sendBusy) return;

    setSendBusy(true);
    const sent = await sendMessage(activeUser.id, text);
    if (sent) {
      setThread((prev) => [...prev, sent]);
      setInput('');
      refreshConversations();
    }
    setSendBusy(false);
  }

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

  return (
    <>
      <button
        type="button"
        onClick={openNotifications}
        aria-label={t('a11y.notifications')}
        title={t('a11y.notifications')}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-line/60 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
      >
        <Bell size={14} strokeWidth={1.75} />
        {unreadNotif > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[9px] leading-none text-white">
            {unreadNotif > 9 ? '9+' : unreadNotif}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={toggleChat}
        aria-label={t('a11y.messages')}
        title={t('a11y.messages')}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-line/60 text-ink-muted transition hover:bg-surface-2 hover:text-ink"
      >
        <MessageSquare size={14} strokeWidth={1.75} />
        {unreadMessages > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[9px] leading-none text-white">
            {unreadMessages > 9 ? '9+' : unreadMessages}
          </span>
        )}
      </button>

      {mounted && toast &&
        createPortal(
          <button
            type="button"
            onClick={openNotifications}
            className="fixed right-3 top-16 z-[80] w-[17rem] rounded-2xl border border-line bg-surface p-3 text-left shadow-2xl transition hover:border-primary/40"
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

      {mounted && notifOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex justify-end">
            <button
              type="button"
              aria-label={t('a11y.closeNotifications')}
              onClick={() => setNotifOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <aside className="relative flex h-full w-full max-w-sm flex-col border-l border-line bg-canvas shadow-2xl">
              <header className="flex items-center justify-between border-b border-line px-4 py-3">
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
              </header>

              <div className="flex-1 overflow-y-auto p-3">
                {notifications.length === 0 ? (
                  <p className="p-3 text-sm text-ink-muted">
                    {t('social.noNotifications')}
                  </p>
                ) : (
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
                                      <Loader2 size={11} className="animate-spin" />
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
                )}
              </div>
            </aside>
          </div>,
          document.body
        )}

      {mounted && chatOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex justify-end">
            <button
              type="button"
              aria-label={t('a11y.closeMessages')}
              onClick={() => setChatOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <aside className="relative flex h-full w-full max-w-md flex-col border-l border-line bg-canvas shadow-2xl">
              <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                {activeUser ? (
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveUser(null);
                        setThread([]);
                        setInput('');
                      }}
                      aria-label={t('a11y.backToList')}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                    >
                      <ChevronLeft size={15} strokeWidth={2} />
                    </button>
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
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label={t('a11y.close')}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                >
                  <X size={14} strokeWidth={2} />
                </button>
              </header>

              {!activeUser ? (
                <div className="flex-1 overflow-y-auto p-3">
                  {conversations.length === 0 ? (
                    <p className="p-3 text-sm leading-relaxed text-ink-muted">
                      {t('social.noConversations')}
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {conversations.map((c) => (
                        <li key={c.user.id}>
                          <button
                            type="button"
                            onClick={() => setActiveUser(c.user)}
                            className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-surface-2"
                          >
                            <Avatar actor={c.user} size={36} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm text-ink">
                                {c.user.display_name ?? t('common.artist')}
                              </p>
                              <p className="truncate text-xs text-ink-muted">
                                {c.lastMessage}
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <span className="font-mono text-[10px] text-ink-muted">
                                {timeAgo(c.lastAt, language)}
                              </span>
                              {c.unread > 0 && (
                                <span className="rounded-full bg-primary px-1.5 font-mono text-[10px] leading-4 text-white">
                                  {c.unread}
                                </span>
                              )}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <>
                  <div
                    ref={threadRef}
                    className="flex-1 space-y-2 overflow-y-auto p-3"
                  >
                    {threadLoading && thread.length === 0 && (
                      <p className="text-sm text-ink-muted">
                        {t('social.loadingThread')}
                      </p>
                    )}
                    {!threadLoading && thread.length === 0 && (
                      <p className="text-sm text-ink-muted">
                        {t('social.emptyThread')}
                      </p>
                    )}
                    {thread.map((m) => {
                      const mine = m.sender_id === user.id;
                      return (
                        <div
                          key={m.id}
                          className={mine ? 'flex justify-end' : 'flex justify-start'}
                        >
                          <div
                            className={[
                              'max-w-[80%] rounded-2xl px-3 py-2 text-sm',
                              mine
                                ? 'bg-primary text-white'
                                : 'bg-surface-2 text-ink',
                            ].join(' ')}
                          >
                            <p className="whitespace-pre-wrap break-words">
                              {m.content}
                            </p>
                            <p
                              className={[
                                'mt-0.5 font-mono text-[9px]',
                                mine ? 'text-white/70' : 'text-ink-muted/70',
                              ].join(' ')}
                            >
                              {timeAgo(m.created_at, language)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitMessage();
                    }}
                    className="flex items-end gap-2 border-t border-line p-2"
                  >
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
                      className="min-h-[40px] flex-1 resize-none rounded-2xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                    />
                    <button
                      type="submit"
                      disabled={sendBusy || !input.trim()}
                      aria-label={t('a11y.send')}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90 disabled:opacity-40"
                    >
                      {sendBusy ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Send size={14} strokeWidth={2} />
                      )}
                    </button>
                  </form>
                </>
              )}
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
