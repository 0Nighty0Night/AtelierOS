'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Crop, ImagePlus, Images, Loader2, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { createClient } from '@/lib/supabase/client';
import { GalleryPicker } from '@/components/gallery-picker';
import { ImageEditor } from '@/components/image-editor';
import { MEDIUM_SUGGESTIONS } from '@/components/community/critique-preferences';
import { fileToResizedDataUrl } from '@/lib/community-client';
import { COMMUNITY_CAPTION_MAX_CHARS } from '@/lib/schemas';
import { publishWork, uploadToGallery } from '@/lib/community-works-client';

/** Wybrane zdjęcie: z galerii (ma id) albo nowe z dysku (trafi do galerii przy publikacji). */
type Source = { kind: 'gallery'; id: string; dataUrl: string } | { kind: 'file'; file: File; preview: string };

/**
 * Udostępnienie pracy do krytyki (plan §16.3). Galeria nie miała dotąd
 * uploadu poza czatem z mentorem, więc w Community nowe zdjęcie można
 * wgrać tutaj — z kadrowaniem i obrotem (`ImageEditor`).
 */
export default function ShareForCritiquePage() {
  const { t } = useI18n();
  const router = useRouter();
  const { user } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [medium, setMedium] = useState('');
  const [open, setOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Domyślne z ustawień (plan §13): dostępność do krytyki i medium.
  useEffect(() => {
    if (!user) return;
    createClient()
      .from('profiles')
      .select('critique_default_open, preferred_medium')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setOpen(data.critique_default_open !== false);
        if (data.preferred_medium) setMedium(data.preferred_medium);
      });
  }, [user]);

  useEffect(() => () => {
    if (source?.kind === 'file') URL.revokeObjectURL(source.preview);
  }, [source]);

  function onFile(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return;
    setSource({ kind: 'file', file, preview: URL.createObjectURL(file) });
  }

  async function publish() {
    if (!source) return;
    setSaving(true);
    setError(null);
    try {
      const galleryItemId =
        source.kind === 'gallery'
          ? source.id
          : await uploadToGallery(
              (caption.trim() || source.file.name).slice(0, 80),
              await fileToResizedDataUrl(source.file, 1600, 0.85)
            );
      const id = await publishWork({ galleryItemId, caption, medium: medium.trim() || null, open });
      router.replace(`/critique/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('critique.publishError'));
      setSaving(false);
    }
  }

  const preview = source?.kind === 'gallery' ? source.dataUrl : source?.preview;
  const label = 'font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted';

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <header className="flex items-center gap-3">
        <Link
          href="/critique"
          aria-label={t('common.back')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink transition hover:bg-surface-2"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
        </Link>
        <div>
          <p className="eyebrow">{t('critique.module')}</p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            {t('critique.shareTitle')}
          </h1>
        </div>
      </header>

      {preview ? (
        <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={t('common.work')} className="mx-auto max-h-[65vh] w-full object-contain" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            {source?.kind === 'file' && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label={t('crop.edit')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:text-ink"
              >
                <Crop size={14} strokeWidth={2} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSource(null)}
              aria-label={t('communityNew.removePhoto')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:text-ink"
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-10 text-center transition hover:bg-surface/70"
          >
            <ImagePlus size={20} className="text-ink-muted" strokeWidth={1.5} />
            <span className="font-serif text-lg text-ink">{t('critique.uploadNew')}</span>
            <span className="text-xs text-ink-muted">{t('critique.uploadHint')}</span>
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-10 text-center transition hover:bg-surface/70"
          >
            <Images size={20} className="text-ink-muted" strokeWidth={1.5} />
            <span className="font-serif text-lg text-ink">{t('communityNew.pickFromGallery')}</span>
            <span className="text-xs text-ink-muted">{t('critique.galleryHint')}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </div>
      )}

      <label className="block space-y-2">
        <span className={label}>{t('critique.captionLabel')}</span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={3}
          maxLength={COMMUNITY_CAPTION_MAX_CHARS}
          placeholder={t('critique.captionPlaceholder')}
          className="w-full resize-none rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
        />
      </label>

      <label className="block space-y-2">
        <span className={label}>{t('critique.mediumLabel')}</span>
        <input
          list="share-medium"
          value={medium}
          maxLength={40}
          onChange={(e) => setMedium(e.target.value)}
          className="w-full max-w-xs rounded-xl border border-line bg-surface-2/60 px-3.5 py-2 text-sm text-ink outline-none focus:border-primary/60"
        />
        <datalist id="share-medium">
          {MEDIUM_SUGGESTIONS.map((m) => (
            <option key={m} value={m} label={t(`medium.${m}`)} />
          ))}
        </datalist>
      </label>

      <label className="flex items-start gap-3 rounded-2xl border border-line bg-surface/60 p-4">
        <input
          type="checkbox"
          checked={open}
          onChange={(e) => setOpen(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[var(--c-primary)]"
        />
        <span>
          <span className="block text-sm text-ink">{t('critique.allowRating')}</span>
          <span className="block text-xs text-ink-muted">
            {open ? t('critique.allowRatingOn') : t('critique.allowRatingOff')}
          </span>
        </span>
      </label>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs text-ink">
          <strong className="text-accent">{t('common.errorLabel')}:</strong> {error}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Link
          href="/critique"
          className="inline-flex items-center rounded-full border border-line bg-surface-2/60 px-5 py-2.5 text-sm text-ink transition hover:bg-surface-2"
        >
          {t('common.cancel')}
        </Link>
        <button
          type="button"
          onClick={publish}
          disabled={saving || !source}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={2.5} />}
          {t('critique.publish')}
        </button>
      </div>

      <GalleryPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(items) => {
          const it = items[0];
          if (it) setSource({ kind: 'gallery', id: it.id, dataUrl: it.dataUrl });
        }}
        maxSelect={1}
      />

      {editing && source?.kind === 'file' && (
        <ImageEditor
          src={source.preview}
          onCancel={() => setEditing(false)}
          onApply={(blob) => {
            setEditing(false);
            onFile(new File([blob], source.file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
          }}
        />
      )}
    </div>
  );
}
