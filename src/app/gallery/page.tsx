'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';

interface Work {
  id: string;
  name: string;
  data_url: string;
  mentor_header: string | null;
  mentor_scores: Array<{ label: string; value: number }> | null;
  created_at: string;
}

const PAGE_SIZE = 24;

function translateError(message: string): string {
  if (message.includes('column gallery_items.mentor_header does not exist')) {
    return (
      'Baza nie ma jeszcze kolumny mentor_header. Uruchom migrację ' +
      'supabase/migrations/0005_model_and_reviews_fix.pgsql w Supabase → ' +
      'SQL Editor → New query → Run. Surowy błąd: ' +
      message
    );
  }
  if (
    message.includes('Could not find the table') ||
    message.includes('schema cache')
  ) {
    return (
      'Brak tabeli w bazie Supabase. Uruchom migrację ' +
      'supabase/migrations/0005_model_and_reviews_fix.pgsql w Supabase → SQL Editor. ' +
      'Surowy błąd: ' +
      message
    );
  }
  if (message.includes('permission denied')) {
    return (
      'Brak uprawnień w bazie. Uruchom migrację ' +
      'supabase/migrations/0001_init.pgsql w Supabase → SQL Editor. Surowy błąd: ' +
      message
    );
  }
  return message;
}

function GalleryImage({ src, alt }: { src: string; alt: string }) {
  const { t } = useI18n();
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  if (state === 'error') {
    return (
      <button
        type="button"
        onClick={() => {
          setState('loading');
          setAttempt((a) => a + 1);
        }}
        className="flex aspect-square w-full flex-col items-center justify-center gap-1 bg-surface-2 text-xs text-ink-muted transition hover:bg-surface-2/70"
      >
        <span>{t('gallery.imageError')}</span>
        <span className="text-[10px] underline">{t('common.retry')}</span>
      </button>
    );
  }

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-surface-2">
      {state === 'loading' && (
        <div className="absolute inset-0 animate-pulse bg-surface-2" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={attempt}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          state === 'loaded' ? 'opacity-100' : 'opacity-0'
        }`}
        onLoad={() => setState('loaded')}
        onError={() => setState('error')}
      />
    </div>
  );
}

export default function GalleryPage() {
  const { t } = useI18n();
  const [works, setWorks] = useState<Work[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (id: string, from: number, append: boolean) => {
      const supabase = createClient();
      const to = from + PAGE_SIZE - 1;
      const { data, error: err } = await supabase
        .from('gallery_items')
        .select(
          'id, name, data_url, mentor_header, mentor_scores, created_at'
        )
        .eq('user_id', id)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (err) {
        setError(translateError(err.message));
        return;
      }

      const rows = (data ?? []) as Work[];
      if (append) {
        setWorks((prev) => [...prev, ...rows]);
      } else {
        setWorks(rows);
      }
      setHasMore(rows.length === PAGE_SIZE);
    },
    []
  );

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        setLoading(false);
        return;
      }
      setUserId(data.user.id);
      await loadPage(data.user.id, 0, false);
      setLoading(false);
    });
  }, [loadPage]);

  async function loadMore() {
    if (!userId || loadingMore) return;
    setLoadingMore(true);
    await loadPage(userId, works.length, true);
    setLoadingMore(false);
  }

  async function remove(id: string) {
    const supabase = createClient();
    await supabase.from('gallery_items').delete().eq('id', id);
    setWorks((prev) => prev.filter((w) => w.id !== id));
  }

  const isEmpty = works.length === 0;

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          {t('gallery.module')}
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          {t('gallery.title')}
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          {t('gallery.subtitle')}
        </p>
      </header>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
          <strong className="text-accent">{t('common.errorLabel')}:</strong>{' '}
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={`skeleton-${i}`}
              className="aspect-square animate-pulse rounded-2xl border border-line bg-surface-2"
            />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-16 text-center">
          <p className="font-serif text-xl text-ink">
            {t('gallery.emptyTitle')}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {t('gallery.emptyDesc')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {works.map((w) => (
              <div
                key={w.id}
                className="group relative overflow-hidden rounded-2xl border border-line bg-surface"
              >
                <GalleryImage src={w.data_url} alt={w.name} />
                <div className="space-y-1 border-t border-line bg-surface px-3 py-2">
                  <span className="block truncate text-xs text-ink-muted">
                    {w.name}
                  </span>
                  {w.mentor_header ? (
                    <span className="block truncate text-[10px] italic text-ink-muted/80">
                      „{w.mentor_header}"
                    </span>
                  ) : (
                    <span className="block text-[10px] uppercase tracking-[0.15em] text-ink-muted/60">
                      {t('gallery.noReview')}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => remove(w.id)}
                  aria-label={t('gallery.removeAria', { name: w.name })}
                  className="absolute right-2 top-2 rounded-full bg-canvas/80 p-2 text-ink-muted opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:text-primary"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2 text-sm text-ink transition hover:bg-surface-2 disabled:opacity-40"
              >
                {loadingMore && <Loader2 size={14} className="animate-spin" />}
                {loadingMore
                  ? t('common.loading')
                  : t('gallery.showMore')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
