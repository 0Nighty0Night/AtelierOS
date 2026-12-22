'use client';

import { ReportLink } from '@/components/legal/report-link';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Flame,
  Link2,
  Loader2,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { createClient } from '@/lib/supabase/client';
import { CommunityAuthorScores } from '@/components/community/author-scores';
import { useI18n } from '@/lib/i18n/context';
import { ProfileIdentity } from '@/components/profile-identity';
import { AtelierMark } from '@/components/atoms/atelier-mark';
import { ThoughtCard } from '@/components/thought-card';
import { StatBar } from '@/components/stat-bar';
import {
  PostRecord,
  PublicProfile,
  fetchPublicProfile,
} from '@/lib/community-client';
import {
  FriendAction,
  FriendRelation,
  OPEN_CHAT_EVENT,
  loadFriendRelation,
  sendFriendAction,
} from '@/lib/social-client';
import {
  askDecision,
  banUser,
  deleteUserPosts,
  unbanUser,
} from '@/lib/admin-client';
import { Thought, loadThought } from '@/lib/thoughts-client';
import { ta } from '@/lib/artistic-options';
import { getRank } from '@/lib/ranks';
import { getStreakStatus, StreakStatus } from '@/lib/streak';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
// Obserwowanie (backlog #11) — logika czysta w `follows.ts`, I/O
// w `follows-client.ts`. Komponent składa je i utrzymuje optymistyczny
// stan przycisku + licznika obserwujących.
import {
  canFollow,
  nextFollowerCount,
  toggleFollowAction,
} from '@/lib/follows';
import {
  isFollowing as loadIsFollowing,
  loadFollowCounts,
  toggleFollow,
} from '@/lib/follows-client';

const STREAK_LABEL_KEY: Record<StreakStatus, TranslationKey> = {
  active: 'stats.streakActive',
  risk: 'stats.streakRisk',
  broken: 'stats.streakBroken',
  empty: 'stats.streakStart',
};

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();
  const { user, isAdmin, workspaceMode } = useSession();
  const { t, language } = useI18n();
  const userId = params?.id;
  const [ownerMode, setOwnerMode] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return;
    createClient()
      .from('profiles')
      .select('workspace_mode')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => setOwnerMode(data?.workspace_mode ?? null));
  }, [userId]);

  const [data, setData] = useState<{
    profile: PublicProfile;
    posts: PostRecord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [thought, setThought] = useState<Thought | null>(null);
  const [relation, setRelation] = useState<FriendRelation | null>(null);
  const [relationBusy, setRelationBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [adminBusy, setAdminBusy] = useState<string | null>(null);
  const [banReason, setBanReason] = useState('');
  const [toast, setToast] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Stan obserwacji (backlog #11). `followersCount` trzymane osobno od
  // `profile` — przy optymistycznym dodaniu / rollbacku podmieniamy TYLKO
  // licznik, żeby nie ruszać całego bundla profilu.
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followBusy, setFollowBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const result = await fetchPublicProfile(userId);
    setData(result);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Myśl (24 h) — osobny endpoint, żeby profil nie czekał na jej odczyt.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadThought(userId).then((result) => {
      if (!cancelled) setThought(result);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Stan obserwacji — ładujemy raz na zmianę trasy lub widza. Trzymamy
  // `userId` (parametr trasy) jako źródło prawdy dla „kogo oglądamy”, nie
  // `data.profile.id`, bo profil może się jeszcze nie wczytać, a pasek
  // obserwacji powinien działać niezależnie.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async () => {
      const [counts, isFollowingNow] = await Promise.all([
        loadFollowCounts(userId),
        loadIsFollowing(user?.id, userId),
      ]);
      if (cancelled) return;
      setFollowersCount(counts.followers);
      setFollowing(isFollowingNow);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [userId, user?.id]);

  const refreshRelation = useCallback(async () => {
    if (!userId) return;
    if (user?.id === userId) {
      setRelation(null);
      return;
    }
    const rel = await loadFriendRelation(userId);
    setRelation(rel);
  }, [userId, user?.id]);

  useEffect(() => {
    refreshRelation();
  }, [refreshRelation]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  /**
   * Przełączenie obserwacji tego profilu. Optymistycznie zmieniamy
   * `following` + `followersCount` (bez czekania na bazę), a przy błędzie
   * wracamy do poprzednich wartości i pokazujemy toast `follow.error`.
   */
  async function handleFollowToggle() {
    if (!user || followBusy) return;
    if (!canFollow(user.id, userId)) return;

    const action = toggleFollowAction(following);
    const prevFollowing = following;
    const prevCount = followersCount;
    const next = action === 'follow';

    setFollowing(next);
    setFollowersCount(nextFollowerCount(followersCount, next));
    setFollowBusy(true);

    const ok = await toggleFollow(user.id, userId, action);
    setFollowBusy(false);

    if (!ok) {
      setFollowing(prevFollowing);
      setFollowersCount(prevCount);
      setToast({ kind: 'error', text: t('follow.error') });
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {ta(language, 'loadingProfile')}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> {t('community.title')}
        </Link>
        <p className="text-sm text-ink-muted">
          {ta(language, 'profileNotFound')}
        </p>
      </div>
    );
  }

  const { profile, posts } = data;
  const own = user?.id === profile.id;
  const state = relation?.state ?? 'none';
  const targetName = profile.display_name ?? profile.id;

  async function doFriend(action: FriendAction) {
    if (relationBusy) return;
    setRelationBusy(true);
    const ok = await sendFriendAction(profile.id, action);
    if (ok) {
      await refreshRelation();
      if (action === 'request') {
        setToast({ kind: 'ok', text: ta(language, 'invitationSent') });
      }
    } else {
      setToast({ kind: 'error', text: ta(language, 'actionError') });
    }
    setRelationBusy(false);
  }

  async function confirmRemoveFriend() {
    if (relationBusy) return;
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(t('publicProfile.confirmRemoveFriend'));
    if (!confirmed) return;
    setRelationBusy(true);
    const ok = await sendFriendAction(profile.id, 'remove');
    setRelationBusy(false);
    if (ok) {
      await refreshRelation();
      setToast({ kind: 'ok', text: t('publicProfile.friendRemoved') });
    } else {
      setToast({ kind: 'error', text: ta(language, 'actionError') });
    }
  }

  async function adminBan() {
    if (adminBusy) return;
    const decision = askDecision(t, t('admin.banConfirm', { name: targetName }), banReason.trim());
    if (!decision) return;
    setAdminBusy('ban');
    const res = await banUser(profile.id, decision);
    setAdminBusy(null);
    if (res.ok) {
      setBanReason('');
      setToast({ kind: 'ok', text: t('admin.banSuccess') });
      await refresh();
    } else {
      setToast({ kind: 'error', text: res.error ?? t('admin.actionError') });
    }
  }

  async function adminUnban() {
    if (adminBusy) return;
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(t('admin.unbanConfirm', { name: targetName }));
    if (!confirmed) return;
    setAdminBusy('unban');
    const res = await unbanUser(profile.id);
    setAdminBusy(null);
    if (res.ok) {
      setToast({ kind: 'ok', text: t('admin.unbanSuccess') });
      await refresh();
    } else {
      setToast({ kind: 'error', text: res.error ?? t('admin.actionError') });
    }
  }

  async function adminWipePosts() {
    if (adminBusy) return;
    const decision = askDecision(t, t('admin.deleteUserPostsConfirm', { name: targetName }));
    if (!decision) return;
    setAdminBusy('wipe');
    const res = await deleteUserPosts(profile.id, decision);
    setAdminBusy(null);
    if (res.ok) {
      setToast({ kind: 'ok', text: t('admin.deleteUserPostsSuccess') });
      await refresh();
    } else {
      setToast({ kind: 'error', text: res.error ?? t('admin.actionError') });
    }
  }

  function openChat() {
    if (typeof window === 'undefined') return;
    const actor = {
      id: profile.id,
      display_name: profile.display_name ?? null,
      avatar_url: profile.avatar_url ?? null,
    };
    window.dispatchEvent(
      new CustomEvent(OPEN_CHAT_EVENT, { detail: { userId: profile.id, actor } })
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/u/${profile.id}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  // --- Derived stats ---
  const avg = profile.skills.length
    ? Math.round(
        profile.skills.reduce((a, s) => a + s.value, 0) /
          profile.skills.length
      )
    : 0;
  const rank = getRank(avg);
  const streakStatus = getStreakStatus({
    count: profile.streak_count,
    lastDate: profile.streak_last_date,
  });
  const streakLabel = t(STREAK_LABEL_KEY[streakStatus]);
  const streakColor =
    streakStatus === 'active'
      ? 'var(--c-primary)'
      : streakStatus === 'risk'
      ? 'var(--c-accent)'
      : 'var(--c-ink-muted)';
  const rankName = t(`rank.${rank.id}.name` as TranslationKey);
  const rankDescription = t(`rank.${rank.id}.description` as TranslationKey);

  const featuredSkills = (profile.featured_skill_keys ?? [])
    .map((k) => profile.skills.find((s) => s.key === k))
    .filter((s): s is NonNullable<typeof s> => !!s);

  const pinnedPost = profile.pinned_post_id
    ? posts.find((p) => p.id === profile.pinned_post_id) ?? null
    : null;

  // --- Header right slot: friend state machine ---
  // Uwaga mobilna: przycisk „Napisz wiadomość" pokazujemy wyłącznie
  // znajomym — wcześniej był też w stanie „obcy" i na wąskich ekranach
  // nachodził na badge „otwarty na zlecenia" renderowany przez ProfileIdentity.
  // Odznaki ADMIN / BAN są w `ProfileIdentity` (obok h1), więc nie dublujemy
  // ich tutaj w rogu bannera.
  const headerActions = own ? (
    <Link
      href="/profile"
      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90"
    >
      <Settings2 size={11} strokeWidth={2} />
      {ta(language, 'editOwn')}
    </Link>
  ) : state === 'friends' ? (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={openChat}
        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90"
      >
        <MessageSquare size={11} strokeWidth={2} />
        {ta(language, 'messageUser')}
      </button>
      <button
        type="button"
        onClick={confirmRemoveFriend}
        disabled={relationBusy}
        title={t('publicProfile.removeFriend')}
        aria-label={t('publicProfile.removeFriend')}
        className="inline-flex items-center justify-center rounded-full border border-white/40 bg-black/40 p-1.5 text-white backdrop-blur transition hover:bg-black/60 disabled:opacity-50"
      >
        {relationBusy ? (
          <Loader2 size={11} className="animate-spin" />
        ) : (
          <UserMinus size={11} strokeWidth={2} />
        )}
      </button>
    </div>
  ) : state === 'pending_out' ? (
    <button
      type="button"
      onClick={() => doFriend('remove')}
      disabled={relationBusy}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-black/40 px-3 py-1.5 text-[11px] text-white backdrop-blur transition hover:bg-black/60 disabled:opacity-50"
    >
      {relationBusy ? (
        <Loader2 size={11} className="animate-spin" />
      ) : (
        <Clock size={11} strokeWidth={2} />
      )}
      {ta(language, 'invitationSent')}
    </button>
  ) : state === 'pending_in' ? (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => doFriend('accept')}
        disabled={relationBusy}
        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
      >
        {relationBusy ? (
          <Loader2 size={11} className="animate-spin" />
        ) : (
          <Check size={11} strokeWidth={2.5} />
        )}
        {t('publicProfile.acceptInvite')}
      </button>
      <button
        type="button"
        onClick={() => doFriend('decline')}
        disabled={relationBusy}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-black/40 px-3 py-1.5 text-[11px] text-white backdrop-blur transition hover:bg-black/60 disabled:opacity-40"
      >
        <X size={11} strokeWidth={2} />
        {t('publicProfile.decline')}
      </button>
    </div>
  ) : (
    // Stan „obcy": TYLKO zaproszenie. „Napisz wiadomość" jest schowane,
    // bo na mobile nachodziło na badge „otwarty na zlecenia". Zaproszenie
    // jest jedyną akcją sensowną, dopóki nie jesteście znajomymi — po
    // akceptacji pojawi się przycisk wiadomości.
    <button
      type="button"
      onClick={() => doFriend('request')}
      disabled={relationBusy}
      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
    >
      {relationBusy ? (
        <Loader2 size={11} className="animate-spin" />
      ) : (
        <UserPlus size={11} strokeWidth={2} />
      )}
      {ta(language, 'inviteFriends')}
    </button>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> {t('community.title')}
        </Link>
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
        >
          <Link2 size={11} strokeWidth={2} />
          {copied ? ta(language, 'copied') : ta(language, 'copyLink')}
        </button>
      </header>

      {/*
        Handle renderuje `ProfileIdentity` (props `handle`) — chip siedzi
        bezpośrednio przy nazwie użytkownika, a nie pod całą kartą profilu.
        Pole `handle` jest opcjonalne (`PublicProfile.handle?`), więc na
        bazie bez migracji 0013 chip po prostu się nie pojawia.
        Odznaki ADMIN / BAN renderuje ten sam komponent (obok h1).
      */}
      <ProfileIdentity
        profile={profile}
        handle={profile.handle}
        headerRight={headerActions}
      />
      <AtelierMark mode={ownerMode} />

      {toast && (
        <div
          className={[
            'rounded-xl border p-3 text-xs',
            toast.kind === 'ok'
              ? 'border-primary/40 bg-primary/10 text-ink'
              : 'border-accent/40 bg-accent/10 text-ink',
          ].join(' ')}
        >
          {toast.text}
        </div>
      )}

      {/*
        Pasek obserwacji (backlog #11). Świadomie osobny od przycisków
        `headerActions` — „obserwuję" i „jesteśmy znajomymi" to dwa
        niezależne stany (możesz obserwować obcego artystę, nie wysyłając
        zaproszenia). Pasek pokazujemy tylko gdy `canFollow` zwraca `true`,
        czyli gdy jesteśmy zalogowani i nie patrzymy na własny profil.
      */}
      {canFollow(user?.id, profile.id) && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface/60 px-4 py-3 backdrop-blur-sm">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
            {t('follow.followers', { n: followersCount })}
          </span>
          <button
            type="button"
            onClick={handleFollowToggle}
            disabled={followBusy}
            aria-pressed={following}
            className={[
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition disabled:opacity-50',
              following
                ? 'border border-line bg-surface-2/60 text-ink hover:bg-surface-2'
                : 'bg-primary text-white hover:opacity-90',
            ].join(' ')}
          >
            {followBusy ? (
              <Loader2 size={11} className="animate-spin" />
            ) : following ? (
              <UserMinus size={11} strokeWidth={2} />
            ) : (
              <UserPlus size={11} strokeWidth={2} />
            )}
            {t(following ? 'follow.unfollow' : 'follow.follow')}
          </button>
        </section>
      )}

      {!own && <ReportLink path={`/u/${params.id}`} />}

      {isAdmin && !own && (
        <section className="space-y-3 rounded-3xl border border-accent/40 bg-accent/[0.05] p-5 backdrop-blur-sm sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-accent" strokeWidth={1.75} />
            <h2 className="font-serif text-xl text-ink">
              {t('admin.moderationPanel')}
            </h2>
          </div>

          {profile.is_admin && (
            <p className="rounded-xl border border-line bg-surface-2/40 p-3 text-xs text-ink-muted">
              {t('admin.targetIsAdmin')}
            </p>
          )}
          {profile.is_banned && (
            <p className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs text-ink">
              {t('admin.targetIsBanned')}
            </p>
          )}

          <div className="space-y-2">
            <input
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder={t('admin.banReasonPlaceholder')}
              className="w-full rounded-xl border border-line bg-surface/80 px-3 py-2 text-xs text-ink outline-none placeholder:text-ink-muted/60 focus:border-accent/60"
            />

            <div className="flex flex-wrap gap-2">
              {profile.is_banned ? (
                <button
                  type="button"
                  onClick={adminUnban}
                  disabled={!!adminBusy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {adminBusy === 'unban' ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Check size={12} strokeWidth={2.5} />
                  )}
                  {t('admin.unban')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={adminBan}
                  disabled={!!adminBusy || profile.is_admin === true}
                  title={
                    profile.is_admin ? t('admin.targetIsAdmin') : undefined
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {adminBusy === 'ban' ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={12} strokeWidth={2} />
                  )}
                  {t('admin.ban')}
                </button>
              )}

              {posts.length > 0 && (
                <button
                  type="button"
                  onClick={adminWipePosts}
                  disabled={!!adminBusy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-medium text-accent transition hover:bg-accent/20 disabled:opacity-40"
                >
                  {adminBusy === 'wipe' ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Trash2 size={12} strokeWidth={2} />
                  )}
                  {t('admin.deleteUserPosts')}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {thought && <ThoughtCard thought={thought} />}

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Award size={14} strokeWidth={1.75} />
            {t('stats.rank')}
          </div>
          <div className="mt-2 font-serif text-2xl text-ink">{rankName}</div>
          <div className="mt-1 text-xs text-ink-muted">{rankDescription}</div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Target size={14} strokeWidth={1.75} />
            {t('stats.average')}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className="font-serif text-4xl font-medium"
              style={{
                background:
                  'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              {avg}
            </span>
            <span className="font-mono text-xs text-ink-muted">/ 100</span>
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Flame
              size={14}
              strokeWidth={1.75}
              style={{ color: streakColor }}
            />
            {t('stats.streak')}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-medium text-ink">
              {profile.streak_count}
            </span>
            <span className="font-mono text-xs text-ink-muted">
              {t('stats.days')}
            </span>
          </div>
          <div className="mt-1 text-xs" style={{ color: streakColor }}>
            {streakLabel}
          </div>
        </div>
      </section>

      {featuredSkills.length > 0 && (
        <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-primary" strokeWidth={1.75} />
              <h2 className="font-serif text-2xl text-ink">
                {ta(language, 'sectionFeaturedSkills')}
              </h2>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {ta(language, 'featuredBadge')}
            </span>
          </div>
          <div className="space-y-4">
            {featuredSkills.map((s) => (
              <StatBar
                key={s.key}
                label={t(`skill.${s.key}` as TranslationKey)}
                value={s.value}
              />
            ))}
          </div>
        </section>
      )}

      {userId && <CommunityAuthorScores userId={userId} />}

      {/* Paski mentora tylko dla profili wariantu Mentor — w Community byłyby zerami. */}
      {ownerMode !== 'community' && (
      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">{t('stats.skills')}</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {t('profile.mentorLive')}
          </span>
        </div>
        <div className="space-y-6">
          {profile.skills.map((s) => (
            <StatBar
              key={s.key}
              label={t(`skill.${s.key}` as TranslationKey)}
              value={s.value}
            />
          ))}
        </div>
      </section>
      )}

      {pinnedPost && (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl text-ink">
            {ta(language, 'sectionPinned')}
          </h2>
          <Link
            href={`/p/${pinnedPost.id}`}
            className="flex flex-col gap-3 overflow-hidden rounded-3xl border border-line bg-surface/70 p-3 sm:flex-row sm:items-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pinnedPost.image_data}
              alt={pinnedPost.caption ?? t('common.work')}
              className="h-40 w-full rounded-2xl object-cover sm:h-24 sm:w-24"
            />
            <div className="min-w-0 flex-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                {ta(language, 'pinnedBadge')}
              </span>
              <p className="mt-1 truncate text-sm text-ink">
                {pinnedPost.caption || t('profile.noCaption')}
              </p>
              {pinnedPost.mentor_header && workspaceMode !== 'community' && (
                <p className="mt-0.5 truncate text-xs italic text-ink-muted">
                  „{pinnedPost.mentor_header}”
                </p>
              )}
            </div>
          </Link>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-ink">
            {t('publicProfile.works')}
          </h2>
          {posts.length > 0 && (
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {t('publicProfile.postMany', { n: posts.length })}
            </span>
          )}
        </div>

        {posts.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-surface/40 px-6 py-10 text-center text-sm text-ink-muted">
            {t('publicProfile.noWorks')}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {posts.map((p) => (
              <Link
                key={p.id}
                href={`/p/${p.id}`}
                className="group relative overflow-hidden rounded-2xl border border-line bg-surface-2/60"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.image_data}
                  alt={p.caption ?? t('common.work')}
                  loading="lazy"
                  className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                />
                {p.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                    <p className="line-clamp-1 text-[11px] text-white/90">
                      {p.caption}
                    </p>
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
