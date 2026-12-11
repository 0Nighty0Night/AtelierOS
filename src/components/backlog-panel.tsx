'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import { Check, Loader2, Pin, PinOff, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';
import {
  nextPosition,
  reorderPositions,
  splitDone,
  tiltDeg,
  type BacklogItem,
} from '@/lib/backlog';
import {
  applyReorder,
  createBacklogItem,
  deleteBacklogItem,
  loadBacklogItems,
  updateBacklogItem,
} from '@/lib/backlog-client';

const TITLE_MAX = 200;
const NOTE_MAX = 2000;

/**
 * Backlog „do narysowania" (#8) — panel na `/practice`.
 *
 * Dwie sekcje: „do zrobienia" (`open`) i „zrobione" (`done`), rozdzielone
 * `<Ornament>`/`.hairline`. Sortowanie robi `splitDone()` z
 * `src/lib/backlog.ts` (przypięte na górze, potem po `position`).
 *
 * Fiszki mają deterministyczny obrót (`tiltDeg(id)`) — ten sam id daje ten
 * sam kąt przy każdym renderze, więc nie ma „migotania" między SSR a klientem.
 *
 * DnD: HTML5 (`draggable`) + fallback `Alt+↑/↓` — bez nowej biblioteki,
 * zgodnie z BACKLOG #8. Wszystkie mutacje są optymistyczne; przy błędzie
 * przywracamy stan przez `refresh()`.
 *
 * Dostępność:
 *   • `<section>` ma `aria-labelledby` wskazujące na `<h2>` — screen reader
 *     może przeskoczyć do panelu jak do regionu.
 *   • Komunikaty błędów (`error` globalny oraz `formError` w formularzu) mają
 *     `role="alert"` — ogłaszają się od razu po zmianie, bez czekania na
 *     przesunięcie fokusu.
 *   • `<textarea>` ma `aria-label` (jego `<label>` wizualny jest jeden —
 *     dotyczy pola tytułu). Sam placeholder nie wystarcza dla WCAG 1.3.1.
 *   • Przyciski ikon mają `aria-label` i `title` — kursor pokazuje podpowiedź,
 *     a screen reader czyta intencję.
 *
 * Gdy panel jest pusty, empty-state używa `<Ornament>` + `.drop-cap`, więc
 * ekran czyta się jak „otwarty notes", nie jak błąd.
 */
export function BacklogPanel() {
  const { user, loading: sessionLoading } = useSession();
  const { t } = useI18n();

  const [items, setItems] = useState<BacklogItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [draggedId, setDraggedId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const list = await loadBacklogItems();
      setItems(list);
    } catch (e) {
      console.error('[backlog] load failed', e);
      setError(t('backlog.loadError'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    refresh();
  }, [sessionLoading, user?.id, refresh]);

  const list = items ?? [];
  const { open, done } = useMemo(() => splitDone(list), [list]);

  const openForm = () => {
    setFormOpen(true);
    setFormError(null);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanNote = note.trim();
    if (!cleanTitle) {
      setFormError(t('backlog.titleRequired'));
      return;
    }
    if (cleanTitle.length > TITLE_MAX) {
      setFormError(t('backlog.titleMax'));
      return;
    }
    if (cleanNote.length > NOTE_MAX) {
      setFormError(t('backlog.noteMax'));
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const created = await createBacklogItem({
        title: cleanTitle,
        note: cleanNote || null,
        position: nextPosition(list, false),
        pinned: false,
      });
      setItems((prev) => [...(prev ?? []), created]);
      setTitle('');
      setNote('');
      setFormOpen(false);
    } catch (err) {
      console.error('[backlog] create failed', err);
      setFormError(t('backlog.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDone = async (item: BacklogItem) => {
    const patch = { done_at: item.done_at ? null : new Date().toISOString() };
    setItems((prev) =>
      (prev ?? []).map((i) => (i.id === item.id ? { ...i, ...patch } : i))
    );
    try {
      await updateBacklogItem(item.id, patch);
    } catch (err) {
      console.error('[backlog] done failed', err);
      setError(t('backlog.saveError'));
      await refresh();
    }
  };

  const handleTogglePin = async (item: BacklogItem) => {
    const patch = { pinned: !item.pinned };
    setItems((prev) =>
      (prev ?? []).map((i) => (i.id === item.id ? { ...i, ...patch } : i))
    );
    try {
      await updateBacklogItem(item.id, patch);
    } catch (err) {
      console.error('[backlog] pin failed', err);
      setError(t('backlog.saveError'));
      await refresh();
    }
  };

  const handleDelete = async (item: BacklogItem) => {
    if (!confirm(t('backlog.confirmDelete'))) return;
    setItems((prev) => (prev ?? []).filter((i) => i.id !== item.id));
    try {
      await deleteBacklogItem(item.id);
    } catch (err) {
      console.error('[backlog] delete failed', err);
      setError(t('backlog.deleteError'));
      await refresh();
    }
  };

  const handleReorder = async (fromId: string, toId: string | null) => {
    if (fromId === toId) return;
    const res = reorderPositions(list, fromId, toId);
    if (res.updates.length === 0) return;

    const positionById = new Map(res.updates.map((u) => [u.id, u.position]));
    setItems((prev) =>
      (prev ?? []).map((i) =>
        positionById.has(i.id)
          ? { ...i, position: positionById.get(i.id)! }
          : i
      )
    );

    try {
      await applyReorder(res.updates);
    } catch (err) {
      console.error('[backlog] reorder failed', err);
      setError(t('backlog.reorderError'));
      await refresh();
    }
  };

  const handleDrop = (e: DragEvent<HTMLLIElement>, target: BacklogItem) => {
    e.preventDefault();
    if (!draggedId || draggedId === target.id) {
      setDraggedId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropAfter = e.clientY - rect.top > rect.height / 2;
    const bucket = open.filter((i) => i.pinned === target.pinned);
    if (dropAfter) {
      const idx = bucket.findIndex((i) => i.id === target.id);
      const next = bucket[idx + 1];
      handleReorder(draggedId, next ? next.id : null);
    } else {
      handleReorder(draggedId, target.id);
    }
    setDraggedId(null);
  };

  const handleKeyMove = (item: BacklogItem, dir: -1 | 1) => {
    const bucket = open.filter((i) => i.pinned === item.pinned);
    const idx = bucket.findIndex((i) => i.id === item.id);
    if (idx === -1) return;
    if (dir === -1) {
      if (idx === 0) return;
      handleReorder(item.id, bucket[idx - 1].id);
    } else {
      if (idx === bucket.length - 1) return;
      const nextNext = bucket[idx + 2];
      handleReorder(item.id, nextNext ? nextNext.id : null);
    }
  };

  if (sessionLoading || (loading && items === null)) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('common.loading')}
      </div>
    );
  }

  if (!user) return null;

  return (
    <section className="space-y-4" aria-labelledby="backlog-heading">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1">
          <p className="eyebrow">{t('backlog.title')}</p>
          <h2 id="backlog-heading" className="font-serif text-2xl text-ink">
            <SketchUnderline>{t('backlog.openSection')}</SketchUnderline>
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
            {t('backlog.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openForm}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
        >
          <Plus size={12} strokeWidth={2.5} />
          {t('backlog.add')}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink"
        >
          <strong className="text-accent">{t('common.errorLabel')}:</strong>{' '}
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleAdd}
          className="card-atelier space-y-2 border border-line bg-surface/80 p-4"
        >
          <label
            htmlFor="backlog-title"
            className="block text-xs uppercase tracking-[0.16em] text-ink-muted"
          >
            {t('backlog.title')}
          </label>
          <input
            id="backlog-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('backlog.titlePlaceholder')}
            maxLength={TITLE_MAX}
            autoFocus
            className="w-full rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
          />
          <textarea
            id="backlog-note"
            aria-label={t('backlog.notePlaceholder')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('backlog.notePlaceholder')}
            maxLength={NOTE_MAX}
            rows={2}
            className="w-full resize-none rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
          />
          {formError && (
            <p role="alert" className="text-xs text-accent">
              {formError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted hover:text-ink"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {saving && <Loader2 size={12} className="animate-spin" />}
              {saving ? t('common.saving') : t('backlog.add')}
            </button>
          </div>
        </form>
      )}

      {open.length === 0 && done.length === 0 ? (
        <div className="paper-section rounded-3xl border border-line p-8 text-center">
          <Ornament className="mx-auto my-3 max-w-[12rem]" />
          <h3 className="font-serif text-xl text-ink">{t('backlog.empty')}</h3>
          <p className="drop-cap mx-auto mt-2 max-w-lg text-left text-sm leading-relaxed text-ink-muted">
            {t('backlog.emptyDesc')}
          </p>
        </div>
      ) : (
        <>
          {open.length > 0 && (
            <ul className="space-y-2">
              {open.map((item) => (
                <BacklogRow
                  key={item.id}
                  item={item}
                  dragged={draggedId === item.id}
                  onDragStart={() => setDraggedId(item.id)}
                  onDragEnd={() => setDraggedId(null)}
                  onDrop={handleDrop}
                  onToggleDone={() => handleToggleDone(item)}
                  onTogglePin={() => handleTogglePin(item)}
                  onDelete={() => handleDelete(item)}
                  onMoveUp={() => handleKeyMove(item, -1)}
                  onMoveDown={() => handleKeyMove(item, 1)}
                />
              ))}
            </ul>
          )}

          {done.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="eyebrow text-center">{t('backlog.doneSection')}</p>
              <span className="hairline my-2 block" />
              <ul className="space-y-2">
                {done.map((item) => (
                  <BacklogRow
                    key={item.id}
                    item={item}
                    dragged={false}
                    readOnly
                    onDragStart={() => undefined}
                    onDragEnd={() => undefined}
                    onDrop={() => undefined}
                    onToggleDone={() => handleToggleDone(item)}
                    onTogglePin={() => handleTogglePin(item)}
                    onDelete={() => handleDelete(item)}
                    onMoveUp={() => undefined}
                    onMoveDown={() => undefined}
                  />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

interface BacklogRowProps {
  item: BacklogItem;
  dragged: boolean;
  readOnly?: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDrop: (e: DragEvent<HTMLLIElement>, item: BacklogItem) => void;
  onToggleDone: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

function BacklogRow({
  item,
  dragged,
  readOnly = false,
  onDragStart,
  onDragEnd,
  onDrop,
  onToggleDone,
  onTogglePin,
  onDelete,
  onMoveUp,
  onMoveDown,
}: BacklogRowProps) {
  const { t } = useI18n();
  const tilt = tiltDeg(item.id);
  const isDone = Boolean(item.done_at);

  return (
    <li
      draggable={!readOnly}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onDragOver={(e) => {
        if (!readOnly) e.preventDefault();
      }}
      onDrop={readOnly ? undefined : (e) => onDrop(e, item)}
      onKeyDown={(e) => {
        if (readOnly) return;
        if (e.altKey && e.key === 'ArrowUp') {
          e.preventDefault();
          onMoveUp();
        } else if (e.altKey && e.key === 'ArrowDown') {
          e.preventDefault();
          onMoveDown();
        }
      }}
      tabIndex={readOnly ? -1 : 0}
      style={{ transform: `rotate(${tilt}deg)` }}
      className={`card-atelier flex items-start gap-3 border border-line bg-surface/80 p-3 transition ${
        dragged ? 'opacity-50' : ''
      } ${isDone ? 'opacity-60' : ''}`}
    >
      <button
        type="button"
        onClick={onToggleDone}
        aria-label={isDone ? t('backlog.undo') : t('backlog.done')}
        title={isDone ? t('backlog.undo') : t('backlog.done')}
        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/50 text-ink-muted transition hover:border-primary/50 hover:text-primary"
      >
        {isDone ? <RotateCcw size={12} /> : <Check size={12} />}
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`break-words text-sm text-ink ${
            isDone ? 'line-through decoration-1' : ''
          }`}
        >
          {item.title}
        </p>
        {item.note && (
          <p className="mt-1 break-words text-xs leading-relaxed text-ink-muted">
            {item.note}
          </p>
        )}
      </div>

      {!readOnly && (
        <button
          type="button"
          onClick={onTogglePin}
          aria-label={item.pinned ? t('backlog.unpin') : t('backlog.pin')}
          title={item.pinned ? t('backlog.unpin') : t('backlog.pin')}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:text-primary"
        >
          {item.pinned ? <PinOff size={12} /> : <Pin size={12} />}
        </button>
      )}

      <button
        type="button"
        onClick={onDelete}
        aria-label={t('backlog.delete')}
        title={t('backlog.delete')}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:text-accent"
      >
        <Trash2 size={12} />
      </button>
    </li>
  );
}
