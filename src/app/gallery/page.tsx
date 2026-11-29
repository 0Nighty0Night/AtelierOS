'use client';

import { useEffect, useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';

interface Work {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
}

const STORAGE_KEY = 'atelier-os:gallery';

export default function GalleryPage() {
  const [works, setWorks] = useState<Work[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setWorks(parsed);
      } catch {}
    }
  }, []);

  function persist(next: Work[]) {
    setWorks(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function onFiles(files: FileList | null) {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setWorks((prev) => {
          const next = [
            ...prev,
            {
              id:
                typeof crypto !== 'undefined' && 'randomUUID' in crypto
                  ? crypto.randomUUID()
                  : String(Date.now() + Math.random()),
              name: file.name,
              dataUrl: String(reader.result),
              createdAt: Date.now(),
            },
          ];
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          return next;
        });
      };
      reader.readAsDataURL(file);
    });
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
            Twoje szkice i ilustracje trzymane lokalnie w przeglądarce.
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

      {works.length === 0 ? (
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
                src={w.dataUrl}
                alt={w.name}
                className="aspect-square w-full object-cover transition duration-500 group-hover:scale-[1.02]"
              />
              <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-3 py-2">
                <span className="truncate text-xs text-ink-muted">
                  {w.name}
                </span>
              </div>
              <button
                onClick={() => persist(works.filter((x) => x.id !== w.id))}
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
