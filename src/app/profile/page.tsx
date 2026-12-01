'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AtSign,
  Award,
  Check,
  Flame,
  Loader2,
  Pencil,
  Plus,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { StatBar } from '@/components/stat-bar';
import { ProfileIdentity } from '@/components/profile-identity';
import { ProfileCustomizer } from '@/components/profile-customizer';
import { ThoughtEditor } from '@/components/thought-editor';
import { getRank } from '@/lib/ranks';
import { getStreakStatus, StreakStatus } from '@/lib/streak';
import {
  ClientProfile,
  ProfileFieldsPatch,
  loadProfile,
  updateProfileFieldsInDb,
} from '@/lib/profile-client';
import { useSession } from '@/components/session-provider';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { Skill } from '@/lib/types';
import { emitProfileUpdated } from '@/lib/profile-avatar';
import {
  PostRecord,
  deletePost,
  loadMyHandle,
  loadMyPosts,
  timeAgo,
  updatePostCaption,
} from '@/lib/community-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { ta } from '@/lib/artistic-options';

const STREAK_LABEL_KEY: Record<StreakStatus, TranslationKey> = {
  active: 'stats.streakActive',
  risk: 'stats.streakRisk',
  broken: 'stats.streakBroken',
  empty: 'stats.streakStart',
};

export default function ProfilePage() {
  const { user, loading: sessionLoading } = useSession();
  const { t, language } = useI18n();

  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [skills, setSkills] = useState<Skill[]>(DEFAULT_SKILLS);
  const [loaded, setLoaded] = useState(false);
  const [customizing, setCustomizing] = useState(false);

  // Stabilne ID konta (migracja 0012). `null` = brak danych / brak migracji /
  // offline — chip po prostu nie renderuje się i nie ma żadnych crashów.
  const [myHandle, setMyHandle] = useState<string | null>(null);
  const [handleCopied, setHandleCopied] = useState(false);

  const [myPosts, setMyPosts] = useState<PostRecord[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [savingPostId, setSavingPostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [postsError, setPostsError] = useState<string | null>(null);

  async function refreshProfile() {
    const p = await loadProfile();
    if (p) {
      setProfile(p);
      setSkills(p.skills);
    } else {
      setProfile(null);
    }
  }

  async function refreshPosts() {
    const posts = await loadMyPosts();
    setMyPosts(posts);
    setPostsLoading(false);
  }

  useEffect(() => {
    // Czekamy, aż SessionProvider rozstrzygnie sesję. Bez tego loadProfile()
    // mógł startować zanim supabase-js odczyta cookies → loadProfile zwracał
    // null → „Nie znaleziono profilu" mimo zalogowanego użytkownika.
    if (sessionLoading) return;
    if (!user) {
      setLoaded(true);
      setPostsLoading(false);
      setMyHandle(null);
      return;
    }
    refreshProfile().finally(() => setLoaded(true));
    refreshPosts();
    loadMyHandle().then((h) => setMyHandle(h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoading, user?.id]);

  async function copyHandle() {
    if (!myHandle) return;
    try {
      await navigator.clipboard.writeText(myHandle);
      setHandleCopied(true);
      setTimeout(() => setHandleCopied(false), 1800);
    } catch {
      // Brak Clipboard API (HTTP LAN, stara przeglądarka) — chip pozostaje
      // widoczny i zaznaczalny; kopiowanie jest tylko wygodą, nie funkcją.
    }
  }

  async function handleSave(patch: ProfileFieldsPatch) {
    await updateProfileFieldsInDb(patch);
    emitProfileUpdated();
    await refreshProfile();
    setCustomizing(false);
  }

  function startEditPost(post: PostRecord) {
    setPostsError(null);
    setEditingPostId(post.id);
    setDraftCaption(post.caption ?? '');
  }

  function cancelEditPost() {
    setEditingPostId(null);
    setDraftCaption('');
    setPostsError(null);
  }

  async function savePostCaption(id: string) {
    setSavingPostId(id);
    setPostsError(null);
    try {
      await updatePostCaption(id, draftCaption);
      const trimmed = draftCaption.trim();
      setMyPosts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, caption: trimmed ? trimmed : null } : p
        )
      );
      setEditingPostId(null);
      setDraftCaption('');
    } catch (e) {
      setPostsError(
        e instanceof Error ? e.message : t('profile.postLoadingFailure')
      );
    } finally {
      setSavingPostId(null);
    }
  }

  async function removePost(id: string) {
    if (!confirm(t('profile.confirmDeletePost'))) return;
    setDeletingPostId(id);
    setPostsError(null);
    try {
      await deletePost(id);
      setMyPosts((prev) => prev.filter((p) => p.id !== id));
      if (editingPostId === id) cancelEditPost();
    } catch (e) {
      setPostsError(
        e instanceof Error ? e.message : t('profile.postDeleteFailure')
      );
    } finally {
      setDeletingPostId(null);
    }
  }

  if (!loaded || sessionLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('profile.loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm text-ink">
        {t('auth.errorAuth')}
      </div>
    );
  }

  if (!profile) {
    // User jest zalogowany, ale loadProfile zwrócił null — to nie „brak
    // profilu", a realny błąd bazy (najczęściej brak migracji 0010 albo
    // brak wiersza w `public.profiles`). Dajemy konkretny hint zamiast
    // mylącego „Nie znaleziono profilu".
    return (
      <div className="space-y-3 rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm leading-relaxed text-ink">
        <p className="font-medium">{t('profile.loadFailedTitle')}</p>
        <p className="text-ink-muted">{t('profile.loadFailedHint')}</p>
        <button
          type="button"
          onClick={() => {
            setLoaded(false);
            refreshProfile().finally(() => setLoaded(true));
            refreshPosts();
          }}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (customizing) {
    return (
      <ProfileCustomizer
        profile={profile}
        posts={myPosts}
        onSave={handleSave}
        onCancel={() => setCustomizing(false)}
      />
    );
  }

  const avg = skills.length
    ? Math.round(skills.reduce((a, s) => a + s.value, 0) / skills.length)
    : 0;
  const rank = getRank(avg);
  const streak = {
    count: profile.streak_count ?? 0,
    lastDate: profile.streak_last_date ?? '',
  };
  const streakStatus = getStreakStatus(streak);
  const streakLabel = t(STREAK_LABEL_KEY[streakStatus]);
  const streakColor =
    streakStatus === 'active'
      ? 'var(--c-primary)'
      : streakStatus === 'risk'
      ? 'var(--c-accent)'
      : 'var(--c-ink-muted)';

  const rankName = t(`rank.${rank.id}.name` as TranslationKey);
  const rankDescription = t(`rank.${rank.id}.description` as TranslationKey);

  const featuredSkills = profile.featured_skill_keys
    .map((k) => skills.find((s) => s.key === k))
    .filter((s): s is NonNullable<typeof s> => !!s);

  const pinnedPost = profile.pinned_post_id
    ? myPosts.find((p) => p.id === profile.pinned_post_id) ?? null
    : null;

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          {t('profile.module')}
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          {t('profile.title')}
        </h1>
      </header>

      <div className="space-y-2">
        <ProfileIdentity
          profile={profile}
          headerRight={
            <div className="flex items-center gap-1.5">
              {user && (
                <Link
                  href={`/u/${user.id}`}
                  className="inline-flex items-center rounded-full border border-white/40 bg-black/40 px-3 py-1.5 text-[11px] text-white backdrop-blur transition hover:bg-black/60"
                >
                  {ta(language, 'viewProfile')}
                </Link>
              )}
              <button
                type="button"
                onClick={() => setCustomizing(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90"
              >
                <Settings2 size={11} strokeWidth={2} />
                {ta(language, 'editOwn')}
              </button>
            </div>
          }
        />

        {/*
          Stabilne ID konta — `handle` z migracji 0012. Celowo poza kartą
          profilu (pod ProfileIdentity), bo to nie element tożsamości
          artystycznej, a techniczny identyfikator do udostępniania.
          Klik = kopiowanie do schowka (best-effort: bez Clipboard API nic
          się nie stanie, ale chip pozostaje zaznaczalny).
        */}
        {myHandle && (
          <button
            type="button"
            onClick={copyHandle}
            title={myHandle}
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] transition',
              handleCopied
                ? 'border-primary/60 bg-primary/10 text-primary'
                : 'border-line bg-surface-2/40 text-ink-muted hover:border-primary/40 hover:text-ink',
            ].join(' ')}
          >
            {handleCopied ? (
              <Check size={11} strokeWidth={2.5} />
            ) : (
              <AtSign size={11} strokeWidth={2} className="text-primary" />
            )}
            <span className="tracking-[0.02em]">{myHandle}</span>
          </button>
        )}
      </div>

      <ThoughtEditor />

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
              {streak.count}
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

      {pinnedPost && (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl text-ink">
            {ta(language, 'sectionPinned')}
          </h2>
          <Link
            href={`/p/${pinnedPost.id}`}
            className="group flex flex-col gap-3 overflow-hidden rounded-3xl border border-line bg-surface/70 p-3 sm:flex-row sm:items-center"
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
              {pinnedPost.mentor_header && (
                <p className="mt-0.5 truncate text-xs italic text-ink-muted">
                  „{pinnedPost.mentor_header}"
                </p>
              )}
            </div>
          </Link>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">{t('stats.skills')}</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {t('profile.mentorLive')}
          </span>
        </div>
        <div className="space-y-6">
          {skills.map((s) => (
            <StatBar
              key={s.key}
              label={t(`skill.${s.key}` as TranslationKey)}
              value={s.value}
            />
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-6 flex items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl text-ink">
            {t('profile.yourPosts')}
          </h2>
          <Link
            href="/community/new"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
          >
            <Plus size={12} strokeWidth={2.5} />
            {t('community.addWork')}
          </Link>
        </div>

        {postsError && (
          <div className="mb-4 rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
            <strong className="text-accent">{t('common.errorLabel')}:</strong>{' '}
            {postsError}
          </div>
        )}

        {postsLoading ? (
          <p className="text-sm text-ink-muted">{t('profile.loadingPosts')}</p>
        ) : myPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface/40 px-6 py-10 text-center">
            <p className="font-serif text-lg text-ink">
              {t('profile.noPostsTitle')}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {t('profile.noPostsDesc')}
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {myPosts.map((post) => {
              const isEditing = editingPostId === post.id;
              const isSaving = savingPostId === post.id;
              const isDeleting = deletingPostId === post.id;
              const busy = isSaving || isDeleting;

              return (
                <li
                  key={post.id}
                  className="rounded-2xl border border-line bg-surface-2/40 p-3"
                >
                  <div className="flex gap-3">
                    <Link
                      href={`/p/${post.id}`}
                      aria-label={t('social.openPost')}
                      className="shrink-0 transition hover:opacity-90"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.image_data}
                        alt={post.caption ?? t('common.work')}
                        loading="lazy"
                        decoding="async"
                        className="h-20 w-20 rounded-xl border border-line/60 object-cover"
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/p/${post.id}`}
                          className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted transition hover:text-ink"
                        >
                          {timeAgo(post.created_at, language)}
                        </Link>
                        {!isEditing && (
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => startEditPost(post)}
                              disabled={busy}
                              aria-label={t('profile.editPostAria')}
                              title={t('profile.editPostAria')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                            >
                              <Pencil size={13} strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePost(post.id)}
                              disabled={busy}
                              aria-label={t('profile.deletePostAria')}
                              title={t('profile.deletePostAria')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-muted transition hover:border-accent/50 hover:bg-accent/10 hover:text-accent disabled:opacity-40"
                            >
                              {isDeleting ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Trash2 size={13} strokeWidth={1.75} />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            value={draftCaption}
                            onChange={(e) => setDraftCaption(e.target.value)}
                            rows={3}
                            maxLength={500}
                            placeholder={t('profile.captionPlaceholder')}
                            className="w-full resize-none rounded-xl border border-line bg-surface/80 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => savePostCaption(post.id)}
                              disabled={isSaving}
                              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                            >
                              {isSaving ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Check size={12} strokeWidth={2.5} />
                              )}
                              {isSaving ? t('common.saving') : t('common.save')}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditPost}
                              disabled={isSaving}
                              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40"
                            >
                              <X size={12} strokeWidth={2} />
                              {t('common.cancel')}
                            </button>
                          </div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/70">
                            {t('profile.captionNote')}
                          </p>
                        </div>
                      ) : (
                        <Link href={`/p/${post.id}`} className="block">
                          <p className="line-clamp-3 break-words text-sm text-ink">
                            {post.caption || (
                              <span className="text-ink-muted">
                                {t('profile.noCaption')}
                              </span>
                            )}
                          </p>
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
