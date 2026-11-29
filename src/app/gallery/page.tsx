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
        setWorks(JSON.parse(raw));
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
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="font-mono text-2xl">GALERIA</h1>
          <p className="text-sm text-zinc-400">
            Prace trzymane lokalnie w przeglądarce.
          </p>
        </div>
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 rounded-md bg-emerald-500 px-3 py-2 text-sm font-medium text-zinc-950"
        >
          <Upload size={16} /> Dodaj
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
        <div className="rounded-lg border border-dashed border-zinc-700 p-12 text-center text-sm text-zinc-500">
          Brak prac. Dodaj pierwszy obraz.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {works.map((w) => (
            <div
              key={w.id}
              className="group relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={w.dataUrl}
                alt={w.name}
                className="aspect-square w-full object-cover"
              />
              <div className="truncate p-2 text-xs text-zinc-400">
                {w.name}
              </div>
              <button
                onClick={() => persist(works.filter((x) => x.id !== w.id))}
                className="absolute right-2 top-2 rounded-md bg-zinc-950/80 p-1.5 text-rose-400 opacity-0 transition group-hover:opacity-100"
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
