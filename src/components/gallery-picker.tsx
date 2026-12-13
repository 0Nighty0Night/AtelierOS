'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';

interface GalleryItem {
  id: string;
  name: string;
  data_url: string;
  mentor_header: string | null;
  mentor_scores: Array<{ label: string; value: number }> | null;
}

export interface GallerySelection {
  id: string;
  name: string;
  dataUrl: string;
  mentorHeader: string | null;
  mentorScores: Array<{ label: string; value: number }> | null;
}

export function GalleryPicker({
  open,
  onClose,
  onSelect,
  maxSelect = 3,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (items: GallerySelection[]) => void;
  maxSelect?: number;
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSelected([]);
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        setLoading(false);
        return;
      }
      const { data: rows } = await supabase
        .from('gallery_items')
        .select('id, name, data_url, mentor_header, mentor_scores')
        .eq('user_id', data.user.id)
        .order('created_at', { ascending: false })
        .limit(60);
      setItems((rows as GalleryItem[] | null) ?? []);
      setLoading(false);
    });
  }, [open]);

  if (!open) return null;

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= maxSelect) return prev;
      return [...prev, id];
    });
  }

  function confirm() {
    const chosen = items.filter((i) => selected.includes(i.id));
    onSelect(
      chosen.map((i) => ({
        id: i.id,
        name: i.name,
        dataUrl: i.data_url,
        mentorHeader: i.mentor_header,
        mentorScores: i.mentor_scores,
      }))
    );
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-surface ink-shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-serif text-xl text-ink">
            {t('galleryPicker.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('a11y.close')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
          >
            <X size={14} strokeWidth={2} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-ink-muted">
              <Loader2 size={16} className="mr-2 animate-spin" />
              {t('galleryPicker.loading')}
            </div>
          ) : items.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-muted">
              {t('galleryPicker.empty')}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((it) => {
                const isSel = selected.includes(it.id);
                const hasReview = !!it.mentor_header;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => toggle(it.id)}
                    className={[
                      'relative aspect-square overflow-hidden rounded-xl border-2 transition',
                      isSel
                        ? 'border-primary ring-2 ring-primary/30'
                        : 'border-transparent hover:border-line',
                    ].join(' ')}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={it.data_url}
                      alt={it.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                    {hasReview && (
                      <span className="absolute left-1 top-1 rounded-full bg-canvas/85 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-primary backdrop-blur-sm">
                        {t('galleryPicker.mentorBadge')}
                      </span>
                    )}
                    {isSel && (
                      <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-line p-4">
          <span className="font-mono text-xs text-ink-muted">
            {selected.length} / {maxSelect}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={selected.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {t('galleryPicker.addCount', { n: selected.length })}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
