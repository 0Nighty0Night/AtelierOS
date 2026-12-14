'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ExternalLink, Loader2, Pin, Trash2 } from 'lucide-react';
import { fileToDataUrl } from '@/lib/photo-upload';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';
import { tiltDeg } from '@/lib/backlog';
import {
  NOTE_MAX_LENGTH,
  nextItemPosition,
  sortItemsByPosition,
  validateImageUrl,
  validateNote,
  validateOptionalHttpUrl,
  type ReferenceBoard,
  type ReferenceItem,
} from '@/lib/references';

/**
 * Pojedyncza tablica referencji (#10).
 *
 * Obrazy to na razie adresy URL — upload plików dojdzie razem z #41.
 * Kafelki dostają deterministyczny obrót z `tiltDeg()` (ten sam algorytm,
 * co fiszki backlogu #8) — „kartki przypięte do deski” nie mogą drgać przy
 * re-renderze, więc kąt liczymy z `id`, nie losowo.
 */
export default function ReferenceBoardPage() {
  const params = useParams();
  const rawId = params?.id;
  const boardId = Array.isArray(rawId) ? rawId[0] : rawId;

  const { user, loading: sessionLoading } = useSession();
  const { t } = useI18n();

  const [board, setBoard] = useState<ReferenceBoard | null>(null);
  const [items, setItems] = useState<ReferenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (sessionLoading || !boardId) return;
    if (!user) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    setNotFound(false);

    const supabase = createClient();

    Promise.all([
      supabase
        .from('reference_boards')
        .select('id, user_id, title, description, created_at')
        .eq('id', boardId)
        .maybeSingle(),
      supabase
        .from('reference_items')
        .select('id, board_id, image_url, source_url, note, position')
        .eq('board_id', boardId)
        .order('position', { ascending: true }),
    ]).then(([boardRes, itemsRes]) => {
      if (cancelled) return;

      if (boardRes.error) {
        console.error('[references] board load error:', boardRes.error.message);
        setLoadError(true);
        setLoading(false);
        return;
      }
      if (!boardRes.data) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setBoard(boardRes.data as ReferenceBoard);

      if (itemsRes.error) {
        console.error('[references] items load error:', itemsRes.error.message);
        setItems([]);
        setLoadError(true);
      } else {
        setItems(sortItemsByPosition((itemsRes.data ?? []) as ReferenceItem[]));
      }

      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [sessionLoading, user?.id, boardId, reloadKey]);

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !boardId || saving) return;

    const image = photo ? { ok: true as const, url: photo } : validateImageUrl(imageUrl);
    if (!image.ok) {
      setFormError(t('references.errorImageUrl'));
      return;
    }

    const source = validateOptionalHttpUrl(sourceUrl);
    if (!source.ok) {
      setFormError(t('references.errorSourceUrl'));
      return;
    }

    const parsedNote = validateNote(note);
    if (!parsedNote.ok) {
      setFormError(t('references.errorNoteTooLong', { max: NOTE_MAX_LENGTH }));
      return;
    }

    setSaving(true);
    setFormError(null);

    const { error } = await createClient()
      .from('reference_items')
      .insert({
        board_id: boardId,
        image_url: image.url,
        source_url: source.url,
        note: parsedNote.note,
        position: nextItemPosition(items),
      });

    if (error) {
      console.error('[references] item create error:', error.message);
      setFormError(t('references.saveError'));
      setSaving(false);
      return;
    }

    setImageUrl('');
    setPhoto(null);
    setSourceUrl('');
    setNote('');
    setFormOpen(false);
    setSaving(false);
    setReloadKey((key) => key + 1);
  }

  async function removeItem(id: string) {
    if (deletingId) return;
    if (!confirm(t('references.confirmDeleteItem'))) return;

    setDeletingId(id);
    const { error } = await createClient()
      .from('reference_items')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('[references] item delete error:', error.message);
      setLoadError(true);
    } else {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
    setDeletingId(null);
  }

  if (loading || sessionLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('common.loading')}
      </div>
    );
  }

  if (notFound || !board) {
    return (
      <div className="space-y-6">
        <Link
          href="/references"
          className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted transition hover:text-ink"
        >
          <ArrowLeft size={12} strokeWidth={2} />
          {t('references.back')}
        </Link>
        <section className="paper-section rounded-3xl border border-dashed border-line px-6 py-16 text-center">
          <Ornament className="mx-auto my-3 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">
            {t('references.notFoundTitle')}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            {t('references.notFoundDesc')}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Link
        href="/references"
        className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted transition hover:text-ink"
      >
        <ArrowLeft size={12} strokeWidth={2} />
        {t('references.back')}
      </Link>

      <header className="space-y-3">
        <p className="eyebrow">{t('references.module')}</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          <SketchUnderline>{board.title}</SketchUnderline>
        </h1>
        {board.description ? (
          <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
            {board.description}
          </p>
        ) : null}
      </header>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-y border-line/40 py-3">
        <p className="plate-label">
          {items.length === 1
            ? t('references.itemsCountOne')
            : t('references.itemsCountMany', { n: items.length })}
        </p>
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/80">
          {t('references.privateBadge')}
        </p>
      </div>

      {!formOpen ? (
        <button
          type="button"
          onClick={() => {
            setFormOpen(true);
            setFormError(null);
          }}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2"
        >
          <Pin size={14} strokeWidth={2} />
          {t('references.addItem')}
        </button>
      ) : (
        <form onSubmit={addItem} className="card-atelier space-y-3 p-4 sm:p-5">
          <label className="block space-y-1">
            <span className="eyebrow">{t('references.fields.imageUrl')}</span>
            <input
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder={t('references.fields.imageUrlPlaceholder')}
              inputMode="url"
              className="w-full rounded-xl border border-line/60 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent/60"
            />
          </label>
          <div className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted/70">
              {t('photo.orUpload')}
            </span>
            {photo ? (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="max-h-32 rounded-xl border border-line object-contain" />
                <button type="button" onClick={() => setPhoto(null)} className="mt-1 text-xs text-ink-muted underline">
                  {t('photo.remove')}
                </button>
              </div>
            ) : (
              <input
                type="file"
                accept="image/*"
                className="block text-xs text-ink-muted"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    setPhoto(await fileToDataUrl(file));
                  } catch {
                    setFormError(t('photo.error'));
                  }
                }}
              />
            )}
          </div>

          <label className="block space-y-1">
            <span className="eyebrow">{t('references.fields.sourceUrl')}</span>
            <input
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder={t('references.fields.sourceUrlPlaceholder')}
              inputMode="url"
              className="w-full rounded-xl border border-line/60 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent/60"
            />
          </label>

          <label className="block space-y-1">
            <span className="eyebrow">{t('references.fields.note')}</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={NOTE_MAX_LENGTH}
              placeholder={t('references.fields.notePlaceholder')}
              className="w-full resize-none rounded-xl border border-line/60 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent/60"
            />
          </label>

          {formError && (
            <p className="text-xs text-accent" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {saving ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Pin size={14} strokeWidth={2} />
              )}
              {saving ? t('references.saving') : t('references.addItem')}
            </button>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setFormError(null);
              }}
              className="rounded-full border border-line/60 px-4 py-2 text-sm text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {loadError && (
        <p className="text-sm text-accent" role="alert">
          {t('references.loadError')}
        </p>
      )}

      {items.length === 0 ? (
        <section className="paper-section rounded-3xl border border-dashed border-line px-6 py-16 text-center">
          <Ornament className="mx-auto my-3 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">
            {t('references.boardEmpty')}
          </p>
          <p className="drop-cap mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
            {t('references.boardEmptyDesc')}
          </p>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isDeleting = deletingId === item.id;
            return (
              <li
                key={item.id}
                className="card-atelier group relative overflow-hidden"
                style={{ transform: `rotate(${tiltDeg(item.id)}deg)` }}
              >
                <div className="relative aspect-[4/5] bg-canvas">
                  {broken[item.id] ? (
                    <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-ink-muted">
                      {t('gallery.imageError')}
                    </div>
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.image_url}
                      alt={item.note ?? board.title}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setBroken((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    disabled={isDeleting}
                    aria-label={t('references.deleteItem')}
                    title={t('references.deleteItem')}
                    className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:text-accent disabled:opacity-40"
                  >
                    {isDeleting ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Trash2 size={13} strokeWidth={1.75} />
                    )}
                  </button>
                </div>

                {(item.note || item.source_url) && (
                  <div className="space-y-2 p-3">
                    {item.note ? (
                      <p className="text-sm leading-snug text-ink">
                        {item.note}
                      </p>
                    ) : null}

                    {item.source_url ? (
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-accent transition hover:opacity-80"
                      >
                        <ExternalLink size={11} strokeWidth={2} />
                        {t('references.source')}
                      </a>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
