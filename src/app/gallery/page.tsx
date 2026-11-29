'use client';

import { useEffect, useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface Work {
  id: string;
  name: string;
  data_url: string;
  created_at: string;
}

export default function GalleryPage() {
  const [works, setWorks] = useState<Work[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        setLoading(false);
        return;
      }
      setUserId(data.user.id);
      const { data: rows } = await supabase
        .from('gallery_items')
        .select('id, name, data_url, created_at')
        .eq('user_id', data.user.id)
        .order('created_at', { ascending: false });
      setWorks(rows ?? []);
      setLoading(false);
    });
  }, []);

  async function onFiles(files: FileList | null) {
    if (!files || !userId) return;
    const supabase = createClient();
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () =>
          reject(reader.error ?? new Error('Nie udało się odczytać pliku'));
        reader.readAsDataURL(file);
      });
      const { data } = await supabase
        .from('gallery_items')
        .insert({ user_id: userId, name: file.name, data_url: dataUrl })
        .select('id, name, data_url, created_at')
        .single();
      if (data) setWorks((prev) => [data as Work, ...prev]);
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  async function remove(id: string) {
    const supabase = createClient();
    await supabase.from('gallery_items').delete().eq('id', id);
    setWorks((prev) => prev.filter((w) => w.id !== id));
  }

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
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
        >
          <Upload size={14} strokeWidth={2} />
          Dodaj pracę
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

      {loading ? (
        <div className="text-sm text-ink-muted">Ładowanie…</div>
      ) : works.length === 0 ? (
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
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {works.map((w) => (
            <div
              key={w.id}
              className="group relative overflow-hidden rounded-2xl border border-line bg-surface"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={w.data_url}
                alt={w.name}
                className="aspect-square w-full object-cover transition duration-500 group-hover:scale-[1.02]"
              />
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
      )}
    </div>
  );
}
