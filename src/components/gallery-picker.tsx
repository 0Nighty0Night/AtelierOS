'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface GalleryItem {
  id: string;
  name: string;
  data_url: string;
}

export interface GallerySelection {
  dataUrl: string;
  name: string;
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
        .select('id, name, data_url')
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
    onSelect(chosen.map((i) => ({ dataUrl: i.data_url, name: i.name })));
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-serif text-xl text-ink">Wybierz z galerii</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
          >
            <X size={14} strokeWidth={2} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-ink-muted">
              <Loader2 size={16} className="mr-2 animate-spin" />
              Ładowanie galerii…
            </div>
          ) : items.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-muted">
              Brak prac w galerii. Dodaj pierwszą w zakładce Galeria.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((it) => {
                const isSel = selected.includes(it.id);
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
              Anuluj
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={selected.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              Dodaj ({selected.length})
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
