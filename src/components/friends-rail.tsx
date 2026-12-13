'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import {
  SocialActor,
  loadFriendsOverview,
  openChatWithUser,
} from '@/lib/social-client';
import {
  Thought,
  THOUGHT_MAX_LENGTH,
  loadFriendsThoughts,
  loadMyThought,
  publishThought,
  removeThought,
  thoughtExpired,
  thoughtRemainingLabel,
} from '@/lib/thoughts-client';

/**
 * Prawy panel „Znajomi" — lista znajomych, ich myśli (24 h) i skrót do
 * czatu. Na desktopie stały pasek po prawej (>= xl), poniżej xl szufladka
 * z FAB-a w prawym dolnym rogu.
 *
 * ─── Skala typograficzna (pass czytelności) ──────────────────────────────
 * Panel jest lustrzanym odbiciem `StudioRail` i ma tę samą wąską szerokość
 * (16rem), więc treść była wcześniej bardzo drobna: imię znajomego 12 px,
 * „myśl" 10 px, liczniki 8–10 px. Podnieśliśmy CAŁĄ skalę o ~1 px
 * (imiona 13 px, myśli 11 px, composer 12 px) i zwiększyliśmy wiersze
 * (`py-1.5` → `py-2`, avatar 30 → 32 px, przyciski `h-7` → `h-8`).
 * Szerokości paneli NIE ruszamy — zmiana `w-*` bez analogicznej zmiany
 * `xl:px-72` w layout.tsx / nav.tsx rozjechałaby wspólną oś strony
 * (patrz CLAUDE.md, „Wspólna oś strony”).
 */

function RailAvatar({
  actor,
  size = 32,
}: {
  actor: SocialActor;
  size?: number;
}) {
  const initial = (actor.display_name?.[0] ?? '?').toUpperCase();
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-white"
      style={{
        width: size,
        height: size,
        fontSize: size <= 32 ? 11 : 12,
        background: actor.avatar_url
          ? undefined
          : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
      }}
    >
      {actor.avatar_url ? (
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

interface RailPanelProps {
  friends: SocialActor[];
  thoughts: Record<string, Thought>;
  myThought: Thought | null;
  loading: boolean;
  busy: boolean;
  draft: string;
  error: string | null;
  onDraft: (value: string) => void;
  onPublish: () => void;
  onDelete: () => void;
  onRefresh: () => void;
  /**
   * Start rozmowy z pełnym profilem (id + nazwa + avatar). Przekazujemy
   * całość, nie samo id — inaczej nagłówek czatu pokazuje „Artysta",
   * dopóki nie wczyta się `GET /api/messages`.
   */
  onMessage: (friend: SocialActor) => void;
}

function RailPanel({
  friends,
  thoughts,
  myThought,
  loading,
  busy,
  draft,
  error,
  onDraft,
  onPublish,
  onDelete,
  onRefresh,
  onMessage,
}: RailPanelProps) {
  const { t, language } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  // Countdown myśli odświeża się co 30 s (bez tego „2 h left" zamarza).
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const activeMine =
    myThought && !thoughtExpired(myThought, now) ? myThought : null;

  return (
    <>
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line/60 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <Users size={14} className="text-primary" strokeWidth={1.75} />
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            {t('friendsRail.title')}
          </p>
          {friends.length > 0 && (
            <span className="font-mono text-[11px] text-ink-muted/80">
              {friends.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label={t('friendsRail.refresh')}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
        >
          <RefreshCw
            size={12}
            strokeWidth={2}
            className={loading ? 'animate-spin' : undefined}
          />
        </button>
      </header>

      <div className="shrink-0 border-b border-line/60 px-3.5 py-3">
        {activeMine ? (
          <div className="rounded-2xl bg-surface-2/60 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <span className="text-[13px] leading-none">💭</span>
              <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[13px] leading-snug text-ink">
                {activeMine.content}
              </p>
              <button
                type="button"
                onClick={onDelete}
                disabled={busy}
                aria-label={t('thoughts.delete')}
                title={t('thoughts.delete')}
                className="shrink-0 text-ink-muted transition hover:text-accent disabled:opacity-40"
              >
                <Trash2 size={12} strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted/80">
              {thoughtRemainingLabel(activeMine, language, now)}
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onPublish();
            }}
            className="flex items-center gap-1.5"
          >
            <input
              value={draft}
              onChange={(e) => onDraft(e.target.value)}
              maxLength={THOUGHT_MAX_LENGTH}
              placeholder={t('thoughts.composerPlaceholder')}
              aria-label={t('thoughts.sectionTitle')}
              className="min-w-0 flex-1 rounded-full border border-line bg-surface-2/50 px-3 py-2 text-[12px] text-ink outline-none placeholder:text-ink-muted/70 focus:border-primary/60"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label={t('thoughts.publish')}
              title={t('thoughts.publish')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {busy ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Send size={12} strokeWidth={2} />
              )}
            </button>
          </form>
        )}
        {error && <p className="mt-1.5 text-[11px] text-accent">{error}</p>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {loading && friends.length === 0 ? (
          <p className="px-2 py-2 text-[12px] text-ink-muted">
            {t('friendsRail.loading')}
          </p>
        ) : friends.length === 0 ? (
          <p className="px-2 py-2 text-[12px] leading-relaxed text-ink-muted">
            {t('friendsRail.empty')}
          </p>
        ) : (
          <ul className="space-y-1">
            {friends.map((friend) => {
              const name = friend.display_name ?? t('common.artist');
              const thought = thoughts[friend.id] ?? null;
              return (
                <li
                  key={friend.id}
                  className="group flex items-center gap-2 rounded-2xl px-2 py-2 transition hover:bg-surface-2/70"
                >
                  <Link
                    href={`/u/${friend.id}`}
                    aria-label={t('friendsRail.profileAria', { name })}
                    className="flex min-w-0 flex-1 items-center gap-2.5"
                  >
                    <RailAvatar actor={friend} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-ink">
                        {name}
                      </span>
                      <span
                        className={[
                          'block truncate text-[11px]',
                          thought ? 'text-ink-muted' : 'text-ink-muted/70',
                        ].join(' ')}
                        title={thought?.content ?? undefined}
                      >
                        {thought
                          ? `💭 ${thought.content}`
                          : t('friendsRail.thoughtNone')}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onMessage(friend)}
                    aria-label={t('friendsRail.messageAria', { name })}
                    title={t('friendsRail.messageAria', { name })}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-primary"
                  >
                    <MessageSquare size={13} strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

export function FriendsRail() {
  const { user } = useSession();
  const { t } = useI18n();
  const pathname = usePathname();

  const [friends, setFriends] = useState<SocialActor[]>([]);
  const [thoughts, setThoughts] = useState<Record<string, Thought>>({});
  const [myThought, setMyThought] = useState<Thought | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [overview, friendThoughts, mine] = await Promise.all([
      loadFriendsOverview(),
      loadFriendsThoughts(),
      loadMyThought(),
    ]);

    setFriends(overview.friends);
    const map: Record<string, Thought> = {};
    for (const thought of friendThoughts) map[thought.user_id] = thought;
    setThoughts(map);
    setMyThought(mine);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) {
      setFriends([]);
      setThoughts({});
      setMyThought(null);
      setDrawerOpen(false);
      setLoading(false);
      return;
    }

    refresh();
    // Myśli wygasają po 24 h — odświeżamy listę co minutę.
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [user?.id, refresh]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const handlePublish = useCallback(async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    const created = await publishThought(text);
    if (created) {
      setMyThought(created);
      setDraft('');
    } else {
      setError(t('thoughts.publishError'));
    }
    setBusy(false);
  }, [draft, busy, t]);

  const handleDelete = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const ok = await removeThought();
    if (ok) setMyThought(null);
    else setError(t('thoughts.deleteError'));
    setBusy(false);
  }, [busy, t]);

  // Drawer i panel czatu mają ten sam z-index, a drawer montuje się później —
  // bez zamknięcia drawera czat otwierał się POD nim (wyglądało to jak
  // „nie da się wybrać rozmówcy").
  const startChat = useCallback((friend: SocialActor) => {
    setDrawerOpen(false);
    openChatWithUser(friend.id, friend);
  }, []);

  if (!user) return null;

  // Na czacie composer siedzi przy dolnej krawędzi — nie dokładamy tam FAB-a.
  const hideFab = pathname?.startsWith('/chat');

  const panel = (
    <RailPanel
      friends={friends}
      thoughts={thoughts}
      myThought={myThought}
      loading={loading}
      busy={busy}
      draft={draft}
      error={error}
      onDraft={setDraft}
      onPublish={handlePublish}
      onDelete={handleDelete}
      onRefresh={refresh}
      onMessage={startChat}
    />
  );

  return (
    <>
      {/* Desktop: stały panel po prawej od breakpointu xl (>=1280 px).
          Layout (layout.tsx) rezerwuje `xl:px-72` (18rem pasa), a panel ma
          16rem + `right-3` (16.75rem), więc treść się nie nachodzi i zostaje
          1.25rem oddechu między panelem a kolumną. `bottom-3` — dolna
          krawędź zrównana z lewym panelem (`StudioRail` ma identyczne
          `bottom-3`). */}
      <aside className="fixed bottom-3 right-3 top-[4.75rem] z-40 hidden w-64 flex-col overflow-hidden rounded-3xl border border-line bg-surface/85 backdrop-blur-xl xl:flex">
        {panel}
      </aside>

      {/* Poniżej xl: jedna karta-ikona otwierająca drawer.
          `safe-area-fab` liczy `bottom` od bezpiecznej krawędzi ekranu,
          więc FAB nie wjeżdża pod pasek gestów iOS. */}
      {!hideFab && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={t('friendsRail.open')}
          title={t('friendsRail.open')}
          className="safe-area-fab fixed right-3 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface/90 px-3.5 text-xs text-ink ink-shadow backdrop-blur transition hover:bg-surface-2 xl:hidden"
        >
          <Users size={15} strokeWidth={1.75} />
          {friends.length > 0 && (
            <span className="font-mono text-[11px] text-ink-muted">
              {friends.length}
            </span>
          )}
        </button>
      )}

      {mounted &&
        drawerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex justify-end">
            <button
              type="button"
              aria-label={t('friendsRail.close')}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            {/* `safe-area-drawer` — notch u góry, home indicator u dołu. */}
            <aside className="safe-area-drawer relative flex h-full w-full max-w-xs flex-col border-l border-line bg-canvas ink-shadow-lg">
              <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                <div>
                  <p className="font-serif text-lg text-ink">
                    {t('friendsRail.title')}
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
                    💭 24h
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label={t('a11y.close')}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
                >
                  <X size={14} strokeWidth={2} />
                </button>
              </header>
              <div className="flex min-h-0 flex-1 flex-col">{panel}</div>
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
