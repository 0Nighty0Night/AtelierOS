'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Flame, Plus, Search, Shuffle, Sparkles, X } from 'lucide-react';
import { PostCard } from '@/components/post-card';
import {
  FeedSort,
  PostRecord,
  loadFeed,
  searchUsers,
  UserSearchResult,
} from '@/lib/community-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const FEED_SORTS: {
  id: FeedSort;
  labelKey: TranslationKey;
  icon: typeof Flame;
}[] = [
  { id: 'hot', labelKey: 'community.sortHot', icon: Flame },
  { id: 'new', labelKey: 'community.sortNew', icon: Sparkles },
  { id: 'random', labelKey: 'community.sortRandom', icon: Shuffle },
];

export default function CommunityPage() {
  const { t } = useI18n();
  const [feed, setFeed] = useState<PostRecord[]>([]);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<FeedSort>('new');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadFeed(sort).then((result) => {
      if (cancelled) return;
      setFeed(result.posts);
      setFeedError(result.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [sort]);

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

  function closeSearch() {
    setSearchOpen(false);
    setQuery('');
    setResults([]);
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          {t('community.module')}
        </p>
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            {t('community.title')}
          </h1>
          <div className="flex flex-wrap gap-2">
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
        {FEED_SORTS.map((option) => {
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
                          <p className="min-w-0 truncate text-sm text-ink">
                            {r.display_name ?? t('common.artist')}
                          </p>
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
        <div className="text-sm text-ink-muted">{t('common.loading')}</div>
      ) : feed.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-16 text-center">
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
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </div>
  );
}
