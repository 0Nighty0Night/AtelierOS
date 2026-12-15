'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, ImagePlus, Loader2, X } from 'lucide-react';
import {
  GalleryPicker,
  GallerySelection,
} from '@/components/gallery-picker';
import { createPost, getLastPostSkills } from '@/lib/community-client';
import { loadSkillsFromDb } from '@/lib/profile-client';
import { useI18n } from '@/lib/i18n/context';
import { fileToDataUrl } from '@/lib/photo-upload';
import { useSession } from '@/components/session-provider';

export default function NewPostPage() {
  const router = useRouter();
  const { t } = useI18n();
  // Plan §16.4: w Community post nie niesie danych mentora.
  const { workspaceMode, isAdmin } = useSession();
  const community = workspaceMode === 'community';
  const [picked, setPicked] = useState<GallerySelection | null>(null);
  const [caption, setCaption] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin: zdjęcie prosto z dysku, bez wcześniejszego wrzucania do galerii/czatu.
  async function pickFile(file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setPicked({ id: '', name: file.name, dataUrl, mentorHeader: null, mentorScores: null });
      setError(null);
    } catch {
      setError(t('profile.saveError'));
    }
  }

  async function save() {
    if (!picked) {
      setError(t('communityNew.needImage'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const [before, after] = await Promise.all([
        getLastPostSkills(),
        loadSkillsFromDb(),
      ]);
      await createPost({
        caption: caption.trim(),
        imageDataUrl: picked.dataUrl,
        mentorHeader: community ? null : picked.mentorHeader,
        mentorScores: community ? null : picked.mentorScores,
        skillsBefore: before,
        skillsAfter: after,
      });
      router.push('/community');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('profile.saveError'));
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <header className="flex items-center gap-3">
        <Link
          href="/community"
          aria-label={t('common.back')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink transition hover:bg-surface-2"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
        </Link>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
            {t('community.module')}
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            {t('communityNew.title')}
          </h1>
        </div>
      </header>

      <section className="space-y-3">
        {picked ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={picked.dataUrl}
                alt={t('common.work')}
                className="mx-auto max-h-[70vh] w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setPicked(null)}
                aria-label={t('communityNew.removePhoto')}
                className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:text-ink"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </div>
            {picked.mentorHeader && (
              <div className="border-t border-line bg-surface-2/40 p-3">
                <p className="text-xs italic text-ink">
                  „{picked.mentorHeader}”
                </p>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex w-full flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line bg-surface/40 px-6 py-12 text-center transition hover:bg-surface/70"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
              <ImagePlus size={18} className="text-ink-muted" strokeWidth={1.5} />
            </span>
            <span className="font-serif text-lg text-ink">
              {t('communityNew.pickFromGallery')}
            </span>
            <span className="text-xs text-ink-muted">
              {t('communityNew.pickHint')}
            </span>
          </button>
        )}
        {isAdmin && !picked && (
          <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-primary/40 bg-primary/[0.06] px-4 py-4 text-center transition hover:bg-primary/10">
            <span className="text-sm font-medium text-ink">{t('admin.uploadPhoto')}</span>
            <span className="text-xs text-ink-muted">{t('admin.uploadHint')}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </label>
        )}
      </section>

      <label className="block space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          {t('communityNew.captionLabel')}
        </span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder={t('communityNew.captionPlaceholder')}
          className="w-full resize-none rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
        />
      </label>

      {picked && (
        <section className="space-y-2 rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-lg text-ink">
              {t('communityNew.whatOthersSee')}
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {t('communityNew.fromGallery')}
            </span>
          </div>
          <p className="text-sm text-ink-muted">
            {picked.mentorHeader
              ? t('communityNew.withReview')
              : t('communityNew.withoutReview')}
          </p>
        </section>
      )}

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs text-ink">
          <strong className="text-accent">{t('common.errorLabel')}:</strong>{' '}
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Link
          href="/community"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2.5 text-sm text-ink transition hover:bg-surface-2"
        >
          {t('common.cancel')}
        </Link>
        <button
          type="button"
          onClick={save}
          disabled={saving || !picked}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {saving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Check size={14} strokeWidth={2.5} />
          )}
          {saving ? t('communityNew.publishing') : t('communityNew.publish')}
        </button>
      </div>

      <GalleryPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(items) => setPicked(items[0] ?? null)}
        maxSelect={1}
      />
    </div>
  );
}
