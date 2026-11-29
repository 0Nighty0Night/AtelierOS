'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { fileToResizedDataUrl } from '@/lib/community-client';

interface Work {
  id: string;
  name: string;
  data_url: string;
  created_at: string;
}

const PAGE_SIZE = 24;
const MAX_IMAGE_WIDTH = 1400;
const IMAGE_QUALITY = 0.82;

function GalleryImage({ src, alt }: { src: string; alt: string }) {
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
        <span>Nie udało się załadować</span>
        <span className="text-[10px] underline">Ponów</span>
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
  const [works, setWorks] = useState<Work[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadPage = useCallback(
    async (id: string, from: number, append: boolean) => {
      const supabase = createClient();
      const to = from + PAGE_SIZE - 1;
      const { data, error: err } = await supabase
        .from('gallery_items')
        .select('id, name, data_url, created_at')
        .eq('user_id', id)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (err) {
        setError(err.message);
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

  async function onFiles(files: FileList | null) {
    if (!files || !userId) return;
    setError(null);
    const supabase = createClient();

    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      setUploadingCount((c) => c + 1);
      try {
        const dataUrl = await fileToResizedDataUrl(
          file,
          MAX_IMAGE_WIDTH,
          IMAGE_QUALITY
        );
        const { data, error: err } = await supabase
          .from('gallery_items')
          .insert({ user_id: userId, name: file.name, data_url: dataUrl })
          .select('id, name, data_url, created_at')
          .single();
        if (err) {
          setError(err.message);
          continue;
        }
        if (data) setWorks((prev) => [data as Work, ...prev]);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : 'Nie udało się dodać zdjęcia'
        );
      } finally {
        setUploadingCount((c) => c - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  async function remove(id: string) {
    const supabase = createClient();
    await supabase.from('gallery_items').delete().eq('id', id);
    setWorks((prev) => prev.filter((w) => w.id !== id));
  }

  const isUploading = uploadingCount > 0;
  const isEmpty = works.length === 0 && !isUploading;

  return (
    <div className="space-y-10">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
            Moduł · 03
          </p>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            Galeria prac
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
            Twoje szkice i ilustracje zsynchronizowane z Twoim kontem.
          </p>
        </div>

        <button
          onClick={() => fileRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {isUploading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Upload size={14} strokeWidth={2} />
          )}
          {isUploading ? `Wgrywam (${uploadingCount})…` : 'Dodaj pracę'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => onFiles(e.target.files)}
        />
      </header>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
          <strong className="text-accent">Błąd:</strong> {error}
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
        <button
          onClick={() => fileRef.current?.click()}
          className="group flex w-full flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-16 text-center transition hover:bg-surface/70"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 transition group-hover:bg-primary/20">
            <Upload
              size={18}
              className="text-ink-muted transition group-hover:text-primary"
              strokeWidth={1.5}
            />
          </div>
          <div className="space-y-1">
            <p className="font-serif text-xl text-ink">Puste płótno</p>
            <p className="text-sm text-ink-muted">
              Kliknij, aby dodać pierwszą pracę.
            </p>
          </div>
        </button>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {Array.from({ length: uploadingCount }).map((_, i) => (
              <div
                key={`uploading-${i}`}
                className="flex aspect-square items-center justify-center rounded-2xl border border-line bg-surface"
              >
                <Loader2
                  size={18}
                  className="animate-spin text-ink-muted"
                  strokeWidth={1.5}
                />
              </div>
            ))}
            {works.map((w) => (
              <div
                key={w.id}
                className="group relative overflow-hidden rounded-2xl border border-line bg-surface"
              >
                <GalleryImage src={w.data_url} alt={w.name} />
                <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-3 py-2">
                  <span className="truncate text-xs text-ink-muted">
                    {w.name}
                  </span>
                </div>
                <button
                  onClick={() => remove(w.id)}
                  aria-label={`Usuń ${w.name}`}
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
                {loadingMore ? 'Wczytuję…' : 'Pokaż więcej'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
