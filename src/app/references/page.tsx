'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { FolderOpen, Loader2, Plus, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';
import {
  TITLE_MAX_LENGTH,
  sortBoards,
  toBoardWithCount,
  validateBoardTitle,
  type BoardWithCount,
  type ReferenceBoardRow,
} from '@/lib/references';

/**
 * Lista tablic referencji (#10). Widok celowo spokojniejszy od galerii:
 * tablice są prywatne, więc nie ma tu ocen mentora ani liczników społeczności
 * — tylko tytuł, opis i liczba przypiętych obrazów.
 */
export default function ReferencesPage() {
  const { user, loading: sessionLoading } = useSession();
  const { t } = useI18n();

  const [boards, setBoards] = useState<BoardWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // Czekamy na sesję — bez tego zapytanie leci zanim supabase-js
    // wstrzyknie cookies i RLS zwraca pustkę.
    if (sessionLoading) return;
    if (!user) {
      setBoards([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(false);

    createClient()
      .from('reference_boards')
      .select(
        'id, user_id, title, description, created_at, reference_items(count)'
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error('[references] load error:', error.message);
          setBoards([]);
          setLoadError(true);
        } else {
          setBoards(
            sortBoards(
              ((data ?? []) as ReferenceBoardRow[]).map(toBoardWithCount)
            )
          );
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionLoading, user?.id, reloadKey]);

  async function createBoard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || saving) return;

    const parsed = validateBoardTitle(title);
    if (!parsed.ok) {
      setFormError(
        parsed.error === 'empty'
          ? t('references.errorTitleEmpty')
          : t('references.errorTitleTooLong', { max: TITLE_MAX_LENGTH })
      );
      return;
    }

    setSaving(true);
    setFormError(null);

    const { error } = await createClient()
      .from('reference_boards')
      .insert({
        user_id: user.id,
        title: parsed.title,
        description: description.trim() || null,
      });

    if (error) {
      console.error('[references] create error:', error.message);
      setFormError(t('references.saveError'));
      setSaving(false);
      return;
    }

    setTitle('');
    setDescription('');
    setFormOpen(false);
    setSaving(false);
    setReloadKey((key) => key + 1);
  }

  async function removeBoard(id: string) {
    if (deletingId) return;
    if (!confirm(t('references.confirmDeleteBoard'))) return;

    setDeletingId(id);
    const { error } = await createClient()
      .from('reference_boards')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('[references] delete error:', error.message);
      setLoadError(true);
    } else {
      setBoards((prev) => prev.filter((board) => board.id !== id));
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

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="eyebrow">{t('references.module')}</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          <SketchUnderline>{t('references.title')}</SketchUnderline>
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          {t('references.subtitle')}
        </p>
      </header>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-y border-line/40 py-3">
        <p className="plate-label">
          {boards.length === 1
            ? t('references.boardsCountOne')
            : t('references.boardsCountMany', { n: boards.length })}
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
          <Plus size={14} strokeWidth={2} />
          {t('references.newBoard')}
        </button>
      ) : (
        <form onSubmit={createBoard} className="card-atelier space-y-3 p-4 sm:p-5">
          <label className="block space-y-1">
            <span className="eyebrow">{t('references.fields.title')}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={TITLE_MAX_LENGTH}
              placeholder={t('references.newBoard')}
              className="w-full rounded-xl border border-line/60 bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent/60"
            />
          </label>

          <label className="block space-y-1">
            <span className="eyebrow">{t('references.fields.description')}</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={t('references.fields.descriptionPlaceholder')}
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
                <Plus size={14} strokeWidth={2} />
              )}
              {saving ? t('references.creating') : t('references.createBoard')}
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

      {boards.length === 0 ? (
        <section className="paper-section rounded-3xl border border-dashed border-line px-6 py-16 text-center">
          <Ornament className="mx-auto my-3 max-w-[10rem]" />
          <p className="font-serif text-xl text-ink">{t('references.empty')}</p>
          <p className="drop-cap mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
            {t('references.emptyDesc')}
          </p>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => {
            const isDeleting = deletingId === board.id;
            return (
              <li key={board.id} className="card-atelier group relative">
                <Link
                  href={`/references/${board.id}`}
                  className="flex h-full flex-col gap-3 p-4 sm:p-5"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="display-serif min-w-0 break-words text-xl text-ink">
                      {board.title}
                    </span>
                    <FolderOpen
                      size={16}
                      strokeWidth={1.5}
                      className="mt-1 shrink-0 text-ink-muted/70"
                    />
                  </span>

                  {board.description ? (
                    <span className="line-clamp-3 text-sm leading-relaxed text-ink-muted">
                      {board.description}
                    </span>
                  ) : null}

                  <span className="mt-auto flex items-center justify-between gap-2 border-t border-line/40 pt-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                      {board.itemCount === 1
                        ? t('references.itemsCountOne')
                        : t('references.itemsCountMany', {
                            n: board.itemCount,
                          })}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                      {t('references.open')}
                    </span>
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => removeBoard(board.id)}
                  disabled={isDeleting}
                  aria-label={t('references.deleteBoard')}
                  title={t('references.deleteBoard')}
                  className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas/90 text-ink-muted backdrop-blur-sm transition hover:text-accent disabled:opacity-40"
                >
                  {isDeleting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} strokeWidth={1.75} />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
