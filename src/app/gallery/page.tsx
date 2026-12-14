'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { filterByName, queryFromSearch, searchFromQuery } from '@/lib/gallery-filter';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { MentorScore, timeAgo } from '@/lib/community-client';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

interface GalleryItem {
  id: string;
  user_id: string;
  name: string;
  data_url: string;
  mentor_header: string | null;
  mentor_scores: MentorScore[] | null;
  created_at: string;
}

const PAGE_SIZE = 12;

function scoreColor(v: number): string {
  if (v <= 3) return '#e11d48';
  if (v <= 6) return '#f59e0b';
  if (v <= 8) return '#84cc16';
  return '#22c55e';
}

export default function GalleryPage() {
  const { user, loading: sessionLoading, workspaceMode } = useSession();
  // Plan §10.1: w Community galeria nie wspomina mentora.
  const community = workspaceMode === 'community';
  const { t, language } = useI18n();

  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [query, setQuery] = useState('');

  // Stan wyszukiwania w URL (?q=), żeby dało się udostępnić link.
  useEffect(() => {
    setQuery(queryFromSearch(window.location.search));
  }, []);

  function changeQuery(value: string) {
    setQuery(value);
    setVisible(PAGE_SIZE);
    window.history.replaceState(null, '', `${window.location.pathname}${searchFromQuery(value)}`);
  }
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Czekamy na rozstrzygnięcie sesji — bez tego zapytanie leci zanim
    // supabase-js wstrzyknie cookies i RLS zwraca 0 wierszy.
    if (sessionLoading) return;
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const supabase = createClient();

    supabase
      .from('gallery_items')
      .select(
        'id, user_id, name, data_url, mentor_header, mentor_scores, created_at'
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error('[gallery] load error:', error.message);
          setItems([]);
        } else {
          setItems((data ?? []) as GalleryItem[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionLoading, user?.id]);

  async function removeItem(id: string) {
    if (deletingId) return;
    if (!confirm(t(community ? 'gallery.confirmDeleteCommunity' : 'common.confirm'))) return;
    setDeletingId(id);

    const supabase = createClient();
    const { error } = await supabase
      .from('gallery_items')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('[gallery] delete error:', error.message);
    } else {
      setItems((prev) => prev.filter((i) => i.id !== id));
    }
    setDeletingId(null);
  }

  if (loading || sessionLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('common.loading')}
      </div>
    );
  }

  const filtered = filterByName(items, query);
  const shown = filtered.slice(0, visible);
  const hasMore = filtered.length > visible;
  const reviewedCount = items.filter((i) => i.mentor_header).length;

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="eyebrow">{t('gallery.module')}</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          <SketchUnderline>{t('gallery.title')}</SketchUnderline>
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          {t(community ? 'gallery.subtitleCommunity' : 'gallery.subtitle')}
        </p>
      </header>

      {/* --- Redakcyjny pasek statystyk: ile prac, ile z opinią mentora.
          Pojawia się tylko gdy coś jest na ścianie, żeby nie dublować
          pustego stanu poniżej. --- */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-y border-line/40 py-3">
          <p className="plate-label">
            {items.length === 1
              ? t('gallery.itemsCountOne')
              : t('gallery.itemsCountMany', { n: items.length })}
          </p>
          {!community && (
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/80">
              {t('gallery.reviewCount', { n: reviewedCount })}
            </p>
          )}
        </div>
      )}

      {items.length > 0 && (
        <input
          type="search"
          value={query}
          onChange={(e) => changeQuery(e.target.value)}
          placeholder={t('filter.search')}
          aria-label={t('filter.search')}
          className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
        />
      )}

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-16 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
            <ImageIcon size={20} className="text-ink-muted" strokeWidth={1.5} />
          </span>
          <Ornament className="mx-auto my-3 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">
            {t('gallery.emptyTitle')}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {t(community ? 'gallery.emptyDescCommunity' : 'gallery.emptyDesc')}
          </p>
          <Link
            href="/chat"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
          >
            <MessageSquare size={14} strokeWidth={2} />
            {t('chat.title')}
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((item) => {
              const isDeleting = deletingId === item.id;
              const isBroken = broken[item.id];
              return (
                <article
                  key={item.id}
                  className="card-atelier group overflow-hidden transition hover:-translate-y-0.5"
                >
                  <div className="relative aspect-square bg-canvas">
                    {isBroken ? (
                      <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-ink-muted">
                        {t('gallery.imageError')}
                      </div>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.data_url}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBroken((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      disabled={isDeleting}
                      aria-label={t('gallery.removeAria', { name: item.name })}
                      title={t('gallery.removeAria', { name: item.name })}
                      className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:border-accent/50 hover:text-accent disabled:opacity-40"
                    >
                      {isDeleting ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Trash2 size={13} strokeWidth={1.75} />
                      )}
                    </button>
                  </div>

                  <div className="space-y-2 p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="min-w-0 truncate text-sm text-ink">
                        {item.name}
                      </p>
                      <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                        {timeAgo(item.created_at, language)}
                      </span>
                    </div>

                    {item.mentor_header ? (
                      <p className="line-clamp-2 text-xs italic leading-snug text-ink-muted">
                        „{item.mentor_header}”
                      </p>
                    ) : community ? null : (
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/70">
                        {t('gallery.noReview')}
                      </p>
                    )}

                    {item.mentor_scores && item.mentor_scores.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {item.mentor_scores.map((s) => {
                          const pct = (s.value / 10) * 100;
                          return (
                            <div key={s.label} className="space-y-0.5">
                              <div className="flex items-baseline justify-between text-[10px]">
                                <span className="truncate text-ink-muted">
                                  {s.label}
                                </span>
                                <span className="font-mono text-ink">
                                  {s.value}/10
                                </span>
                              </div>
                              <div className="h-1 overflow-hidden rounded-full bg-surface">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pct}%`,
                                    background: scoreColor(s.value),
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2 text-sm text-ink transition hover:bg-surface-2"
              >
                {t('gallery.showMore')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
