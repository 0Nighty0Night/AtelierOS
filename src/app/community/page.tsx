'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AtSign,
  Check,
  Flame,
  Loader2,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { PostCard } from '@/components/post-card';
import { useSession } from '@/components/session-provider';
import {
  FeedSort,
  PostRecord,
  loadFeed,
  loadMyHandle,
  searchUsers,
  UserSearchResult,
} from '@/lib/community-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/**
 * Tryby sortowania feedu. `'following'` (backlog #11) jest filtrem
 * personalnym — pokazujemy go tylko zalogowanym użytkownikom.
 */
const FEED_SORTS: {
  id: FeedSort;
  labelKey: TranslationKey;
  icon: typeof Flame;
}[] = [
  { id: 'new', labelKey: 'community.sortNew', icon: Sparkles },
  { id: 'hot', labelKey: 'community.sortHot', icon: Flame },
  { id: 'following', labelKey: 'feed.onlyFollowing', icon: Users },
  { id: 'random', labelKey: 'community.sortRandom', icon: Shuffle },
];

const PAGE_SIZE = 40;

function FeedSkeleton() {
  return (
    <div className="space-y-6">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="overflow-hidden rounded-3xl border border-line bg-surface/70"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="h-9 w-9 animate-pulse rounded-full bg-surface-2" />
            <div className="space-y-1.5">
              <div className="h-3 w-24 animate-pulse rounded bg-surface-2" />
              <div className="h-2 w-12 animate-pulse rounded bg-surface-2" />
            </div>
          </div>
          <div className="aspect-square w-full animate-pulse bg-surface-2" />
          <div className="space-y-2 p-4">
            <div className="h-3 w-2/3 animate-pulse rounded bg-surface-2" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-surface-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CommunityPage() {
  const { t } = useI18n();
  const { user } = useSession();
  const [feed, setFeed] = useState<PostRecord[]>([]);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  // "Gorące" jest domyślnym widokiem — to najbardziej "feedowy" tryb (ranking).
  const [sort, setSort] = useState<FeedSort>('hot');
  const sentinelRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Własne ID konta (migracja 0013). Pokazujemy je w nagłówku, żeby każdy
  // mógł je zobaczyć i udostępnić bez wejścia na /profile. `null` = brak
  // sesji / brak migracji / offline — chip po prostu się nie renderuje.
  const [myHandle, setMyHandle] = useState<string | null>(null);
  const [handleCopied, setHandleCopied] = useState(false);

  // Initial load + sort change.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFeed([]);
    setCursor(null);
    setHasMore(false);
    setFeedError(null);
    loadFeed(sort, PAGE_SIZE, null).then((result) => {
      if (cancelled) return;
      setFeed(result.posts);
      setFeedError(result.error);
      setCursor(result.next_cursor);
      // Dla "hot"/"random" kursor = null; "new" i "following" idą po created_at.
      setHasMore(!!result.next_cursor);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [sort]);

  // Handle ładujemy raz na zmianę zalogowanego użytkownika.
  useEffect(() => {
    if (!user) {
      setMyHandle(null);
      return;
    }
    let cancelled = false;
    loadMyHandle().then((h) => {
      if (!cancelled) setMyHandle(h);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || !cursor) return;
    setLoadingMore(true);
    const result = await loadFeed(sort, PAGE_SIZE, cursor);
    if (result.error) {
      setLoadingMore(false);
      setHasMore(false);
      return;
    }
    // Dedupe po `id` — ranking "hot" może się przesuwać w trakcie scrollowania,
    // więc ta sama praca może wrócić z sąsiedniej strony.
    setFeed((prev) => {
      const seen = new Set(prev.map((p) => p.id));
      const fresh = result.posts.filter((p) => !seen.has(p.id));
      return [...prev, ...fresh];
    });
    setCursor(result.next_cursor);
    setHasMore(!!result.next_cursor);
    setLoadingMore(false);
  }, [loadingMore, hasMore, cursor, sort]);

  // Infinite scroll dla "hot", "new" i "following"
  // ("random" jest niedeterministyczne).
  useEffect(() => {
    if (!hasMore || sort === 'random') return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: '400px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, sort, loadMore]);

  // Search
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const r = await searchUsers(trimmed);
      setResults(r);
      setSearching(false);
    }, 300);
    return () => {
      clearTimeout(timer);
      setSearching(false);
    };
  }, [query, searchOpen]);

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

  function closeSearch() {
    setSearchOpen(false);
    setQuery('');
    setResults([]);
  }

  function handleDeleted(id: string) {
    setFeed((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="eyebrow">{t('community.module')}</p>
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            <SketchUnderline>{t('community.title')}</SketchUnderline>
          </h1>
          <div className="flex flex-wrap items-center gap-2">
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
                <span className="tracking-[0.02em]">
                  {t('community.yourId', { handle: myHandle })}
                </span>
              </button>
            )}
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2"
            >
              <Search size={14} strokeWidth={1.75} />
              {t('common.search')}
            </button>
            <Link
              href="/community/new"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
            >
              <Plus size={14} strokeWidth={2.5} />
              {t('community.addWork')}
            </Link>
          </div>
        </div>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          {t('community.subtitle')}
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {FEED_SORTS.filter(
          (option) => option.id !== 'following' || !!user
        ).map((option) => {
          const Icon = option.icon;
          const active = sort === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setSort(option.id)}
              aria-pressed={active}
              className={[
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition',
                active
                  ? 'border-primary/60 bg-primary/10 text-primary'
                  : 'border-line bg-surface-2/40 text-ink-muted hover:bg-surface-2/70 hover:text-ink',
              ].join(' ')}
            >
              <Icon size={12} strokeWidth={2} />
              {t(option.labelKey)}
            </button>
          );
        })}
      </div>

      {searchOpen && (
        <div className="relative">
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2/50 px-3.5 py-2.5 transition focus-within:border-primary/60">
            <Search size={14} className="shrink-0 text-ink-muted" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('community.searchPlaceholder')}
              className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted/60"
            />
            <button
              type="button"
              onClick={closeSearch}
              aria-label={t('community.closeSearch')}
              className="rounded-full p-1 text-ink-muted transition hover:text-ink"
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>

          {query.trim().length >= 2 && (
            <div className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
              {searching ? (
                <p className="px-4 py-3 text-xs text-ink-muted">
                  {t('community.searching')}
                </p>
              ) : results.length === 0 ? (
                <p className="px-4 py-3 text-xs text-ink-muted">
                  {t('common.noResults')}
                </p>
              ) : (
                <ul>
                  {results.map((r) => {
                    const initial = (r.display_name?.[0] ?? '?').toUpperCase();
                    return (
                      <li key={r.id}>
                        <Link
                          href={`/u/${r.id}`}
                          onClick={closeSearch}
                          className="flex items-center gap-3 border-b border-line/40 px-3 py-2.5 transition last:border-b-0 hover:bg-surface-2"
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-xs text-white"
                            style={{
                              background: r.avatar_url
                                ? undefined
                                : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                            }}
                          >
                            {r.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={r.avatar_url}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              initial
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-ink">
                              {r.display_name ?? t('common.artist')}
                            </p>
                            {r.handle && (
                              <p className="truncate font-mono text-[10px] tracking-[0.02em] text-ink-muted">
                                {r.handle}
                              </p>
                            )}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {feedError ? (
        <div className="rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm leading-relaxed text-ink">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
            {t('community.dbErrorLabel')}
          </p>
          <p>{feedError}</p>
        </div>
      ) : loading ? (
        <FeedSkeleton />
      ) : sort === 'following' && feed.length === 0 ? (
        // Pusty feed „Obserwowani” — odróżniony od pustej tablicy, bo
        // rozwiązaniem jest wyszukanie artystów, nie dodanie pracy.
        <div className="rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-16 text-center">
          <Ornament className="mx-auto my-3 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">{t('feed.empty')}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {t('feed.onlyFollowing')}
          </p>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white"
          >
            <Search size={14} strokeWidth={2.5} />
            {t('feed.emptyCta')}
          </button>
        </div>
      ) : feed.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-16 text-center">
          <Ornament className="mx-auto my-3 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">
            {t('community.emptyTitle')}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {t('community.emptyDesc')}
          </p>
          <Link
            href="/community/new"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white"
          >
            <Plus size={14} strokeWidth={2.5} />
            {t('community.addWork')}
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {feed.map((p) => (
            <PostCard key={p.id} post={p} onDeleted={handleDeleted} />
          ))}

          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center py-4">
              {loadingMore ? (
                <Loader2 size={20} className="animate-spin text-ink-muted" />
              ) : (
                <span className="h-1 w-1" />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
