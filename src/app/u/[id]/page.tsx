'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Flame,
  Loader2,
  MessageSquare,
  Pencil,
  Target,
  UserPlus,
  X,
} from 'lucide-react';
import { StatBar } from '@/components/stat-bar';
import { PostCard } from '@/components/post-card';
import { getRank } from '@/lib/ranks';
import { getStreakStatus, StreakStatus } from '@/lib/streak';
import {
  fetchPublicProfile,
  PostRecord,
  PublicProfile,
} from '@/lib/community-client';
import {
  FriendAction,
  FriendRelation,
  loadFriendRelation,
  openChatWithUser,
  sendFriendAction,
} from '@/lib/social-client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const STREAK_LABEL_KEY: Record<StreakStatus, TranslationKey> = {
  active: 'stats.streakActive',
  risk: 'stats.streakRisk',
  broken: 'stats.streakBroken',
  empty: 'stats.streakStart',
};

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();
  const { user } = useSession();
  const { t } = useI18n();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [relation, setRelation] = useState<FriendRelation | null>(null);
  const [relationBusy, setRelationBusy] = useState(false);
  const [relationError, setRelationError] = useState<string | null>(null);

  const profileId = params?.id;

  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    fetchPublicProfile(profileId).then((data) => {
      if (cancelled) return;
      if (data) {
        setProfile(data.profile);
        setPosts(data.posts);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  const refreshRelation = useCallback(async () => {
    if (!profileId) return;
    const next = await loadFriendRelation(profileId);
    setRelation(next);
  }, [profileId]);

  useEffect(() => {
    if (!profileId || !user) return;
    if (user.id === profileId) {
      setRelation(null);
      return;
    }
    refreshRelation();
  }, [profileId, user?.id, refreshRelation]);

  async function handleFriend(action: FriendAction) {
    if (!profile) return;
    setRelationBusy(true);
    setRelationError(null);
    const ok = await sendFriendAction(profile.id, action);
    if (ok) {
      await refreshRelation();
    } else {
      setRelationError(t('publicProfile.actionError'));
    }
    setRelationBusy(false);
  }

  if (!loaded) {
    return (
      <div className="text-sm text-ink-muted">
        {t('publicProfile.loading')}
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="space-y-4">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> {t('community.title')}
        </Link>
        <p className="text-sm text-ink-muted">{t('publicProfile.notFound')}</p>
      </div>
    );
  }

  const avg = profile.skills.length
    ? Math.round(
        profile.skills.reduce((a, s) => a + s.value, 0) / profile.skills.length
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

  const initial = (profile.display_name?.[0] ?? '?').toUpperCase();
  const isOwn = user?.id === profile.id;
  const relationState = relation?.state ?? 'none';

  const rankName = t(`rank.${rank.id}.name` as TranslationKey);
  const rankDescription = t(
    `rank.${rank.id}.description` as TranslationKey
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> {t('community.title')}
        </Link>
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          {t('publicProfile.artistProfile')}
        </p>
      </header>

      <section>
        <div className="relative">
          <div className="relative h-40 w-full overflow-hidden rounded-3xl border border-line sm:h-56">
            {profile.banner_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.banner_url}
                alt={t('profile.title')}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background:
                    'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                }}
              />
            )}
          </div>

          <div className="absolute -bottom-12 left-4 sm:-bottom-16 sm:left-6">
            <div
              className="h-24 w-24 overflow-hidden rounded-full border-4 border-canvas bg-surface-2 sm:h-32 sm:w-32"
              style={
                profile.avatar_url
                  ? undefined
                  : {
                      background:
                        'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                    }
              }
            >
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt={t('profile.title')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-4xl text-white sm:text-5xl">
                  {initial}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-3 sm:mt-20 sm:flex-row sm:items-end">
          <h2 className="truncate font-serif text-3xl font-medium tracking-tight text-ink">
            {profile.display_name ?? t('common.artist')}
          </h2>

          {isOwn ? (
            <Link
              href="/profile"
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2"
            >
              <Pencil size={14} strokeWidth={1.75} />
              {t('publicProfile.editMyProfile')}
            </Link>
          ) : (
            <div className="flex shrink-0 flex-wrap gap-2">
              {relationState === 'friends' && (
                <button
                  type="button"
                  onClick={() => openChatWithUser(profile.id)}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
                >
                  <MessageSquare size={14} strokeWidth={2} />
                  {t('publicProfile.message')}
                </button>
              )}

              {relationState === 'none' && (
                <button
                  type="button"
                  onClick={() => handleFriend('request')}
                  disabled={relationBusy}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                >
                  {relationBusy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <UserPlus size={14} strokeWidth={2} />
                  )}
                  {t('publicProfile.inviteFriends')}
                </button>
              )}

              {relationState === 'pending_out' && (
                <button
                  type="button"
                  onClick={() => handleFriend('remove')}
                  disabled={relationBusy}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink-muted transition hover:bg-surface-2 disabled:opacity-40"
                >
                  {relationBusy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Clock size={14} strokeWidth={2} />
                  )}
                  {t('publicProfile.invitationSent')}
                </button>
              )}

              {relationState === 'pending_in' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleFriend('accept')}
                    disabled={relationBusy}
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                  >
                    {relationBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Check size={14} strokeWidth={2.5} />
                    )}
                    {t('publicProfile.acceptInvite')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFriend('decline')}
                    disabled={relationBusy}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2 disabled:opacity-40"
                  >
                    <X size={14} strokeWidth={2} />
                    {t('publicProfile.decline')}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {relationError && (
          <p className="mt-2 text-xs text-accent">{relationError}</p>
        )}
      </section>

      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
          {t('profile.bio')}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
          {profile.bio || (
            <span className="text-ink-muted">{t('publicProfile.noBio')}</span>
          )}
        </p>
      </section>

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

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">
            {t('publicProfile.works')}
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {posts.length === 1
              ? t('publicProfile.postOne')
              : t('publicProfile.postMany', { n: posts.length })}
          </span>
        </div>
        {posts.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('publicProfile.noWorks')}</p>
        ) : (
          <div className="space-y-6">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
