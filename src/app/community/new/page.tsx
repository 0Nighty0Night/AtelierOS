'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Camera, Check, Loader2, X } from 'lucide-react';
import { StatBar } from '@/components/stat-bar';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { loadSkillsFromDb } from '@/lib/profile-client';
import { Skill } from '@/lib/types';
import {
  computeDeltas,
  createPost,
  fileToResizedDataUrl,
  getLastPostSkills,
} from '@/lib/community-client';

export default function NewPostPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [skillsBefore, setSkillsBefore] = useState<Skill[]>(DEFAULT_SKILLS);
  const [skillsAfter, setSkillsAfter] = useState<Skill[]>(DEFAULT_SKILLS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [before, after] = await Promise.all([
        getLastPostSkills(),
        loadSkillsFromDb(),
      ]);
      setSkillsBefore(before);
      setSkillsAfter(after);
    })();
  }, []);

  async function pick(files: FileList | null) {
    if (!files || !files.length) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) {
      setError('Wybierz plik obrazu.');
      return;
    }
    setError(null);
    try {
      const dataUrl = await fileToResizedDataUrl(file, 1400);
      setImageDataUrl(dataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się wczytać.');
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  async function save() {
    if (!imageDataUrl) {
      setError('Dodaj zdjęcie pracy.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createPost({
        caption: caption.trim(),
        imageDataUrl,
        skillsBefore,
        skillsAfter,
      });
      router.push('/community');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się zapisać.');
      setSaving(false);
    }
  }

  const deltas = computeDeltas(skillsBefore, skillsAfter);

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <header className="flex items-center gap-3">
        <Link
          href="/community"
          aria-label="Wróć"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink transition hover:bg-surface-2"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
        </Link>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
            Moduł · 06
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            Nowa praca
          </h1>
        </div>
      </header>

      <section className="space-y-3">
        {imageDataUrl ? (
          <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageDataUrl}
              alt="Podgląd pracy"
              className="mx-auto max-h-[70vh] w-full object-contain"
            />
            <button
              type="button"
              onClick={() => setImageDataUrl(null)}
              aria-label="Usuń zdjęcie"
              className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:text-ink"
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-12 text-center transition hover:bg-surface/70"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
              <Camera size={18} className="text-ink-muted" strokeWidth={1.5} />
            </span>
            <span className="font-serif text-lg text-ink">
              Dodaj zdjęcie pracy
            </span>
            <span className="text-xs text-ink-muted">
              JPG / PNG, dowolny rozmiar (kompresujemy do 1400px).
            </span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => pick(e.target.files)}
        />
      </section>

      <label className="block space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          Opis (opcjonalny)
        </span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Co to za praca? Co ćwiczyłeś?"
          className="w-full resize-none rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
        />
      </label>

      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-xl text-ink">
            Jak ta praca wpłynęła na paski?
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            auto
          </span>
        </div>

        {deltas.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Brak zmian od ostatniej pracy. Paski bez ruchu.
          </p>
        ) : (
          <div className="space-y-4">
            {deltas.map((d) => (
              <div key={d.key} className="space-y-1">
                <StatBar label={d.label} value={d.to} />
                <p
                  className={[
                    'font-mono text-[11px]',
                    d.delta > 0 ? 'text-emerald-500' : 'text-rose-500',
                  ].join(' ')}
                >
                  {d.delta > 0 ? '+' : ''}
                  {d.delta} (z {d.from} na {d.to})
                </p>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-ink-muted/70">
          Wartości liczone są względem poprzedniej pracy. Pierwszy post startuje
          od bazy zerowej.
        </p>
      </section>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs text-ink">
          <strong className="text-accent">Błąd:</strong> {error}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Link
          href="/community"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2.5 text-sm text-ink transition hover:bg-surface-2"
        >
          Anuluj
        </Link>
        <button
          type="button"
          onClick={save}
          disabled={saving || !imageDataUrl}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {saving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Check size={14} strokeWidth={2.5} />
          )}
          {saving ? 'Publikuję…' : 'Opublikuj'}
        </button>
      </div>
    </div>
  );
}
