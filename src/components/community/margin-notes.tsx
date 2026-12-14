'use client';

import { useCallback, useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { timeAgo } from '@/lib/community-client';
import { NOTE_BODY_MAX, threadNotes, type WorkNote } from '@/lib/work-notes';
import { PersonAvatar } from '@/components/community/work-card';

/**
 * Adnotacje na marginesie (#13): praca z numerowanymi pinezkami i wątki pod nią.
 * Pinezkę stawia się kliknięciem w obraz po włączeniu „Przypnij do punktu”.
 */
export function MarginNotes({ workId, image, alt }: { workId: string; image: string | null; alt: string }) {
  const { t, language } = useI18n();
  const [notes, setNotes] = useState<WorkNote[]>([]);
  const [body, setBody] = useState('');
  const [pinMode, setPinMode] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [error, setError] = useState(false);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/community/works/${workId}/notes`).catch(() => null);
    if (res?.ok) setNotes((await res.json()).notes ?? []);
  }, [workId]);

  useEffect(() => {
    load();
  }, [load]);

  async function send(text: string, extra: { parentId?: string; anchorX?: number; anchorY?: number }) {
    if (!text.trim() || sending) return false;
    setSending(true);
    setError(false);
    const res = await fetch(`/api/community/works/${workId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: text, ...extra }),
    }).catch(() => null);
    setSending(false);
    if (!res?.ok) {
      setError(true);
      return false;
    }
    await load();
    return true;
  }

  async function addNote() {
    const ok = await send(body, anchor ? { anchorX: anchor.x, anchorY: anchor.y } : {});
    if (ok) {
      setBody('');
      setAnchor(null);
      setPinMode(false);
    }
  }

  async function addReply(parentId: string) {
    if (await send(replyBody, { parentId })) {
      setReplyBody('');
      setReplyTo(null);
    }
  }

  const threads = threadNotes(notes);
  const pinned = threads.filter((th) => th.note.anchor_x != null);

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={alt}
            onClick={(e) => {
              if (!pinMode) return;
              const r = e.currentTarget.getBoundingClientRect();
              setAnchor({
                x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10,
                y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10,
              });
            }}
            className={`mx-auto max-h-[80vh] w-full object-contain ${pinMode ? 'cursor-crosshair' : ''}`}
          />
        )}
        {pinned.map((th, i) => (
          <span
            key={th.note.id}
            title={th.note.body}
            style={{ left: `${th.note.anchor_x}%`, top: `${th.note.anchor_y}%` }}
            className="pointer-events-none absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent font-mono text-[10px] text-white ink-shadow"
          >
            {i + 1}
          </span>
        ))}
        {anchor && (
          <span
            style={{ left: `${anchor.x}%`, top: `${anchor.y}%` }}
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-accent bg-accent/20"
          />
        )}
      </div>

      <section className="card-atelier space-y-3 border border-line bg-surface/70 p-4">
        <h2 className="font-serif text-xl text-ink">{t('notes.title')}</h2>

        {threads.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('notes.empty')}</p>
        ) : (
          <ul className="space-y-3">
            {threads.map(({ note, replies }) => {
              const pinIndex = pinned.findIndex((p) => p.note.id === note.id);
              return (
                <li key={note.id} className="space-y-2 border-l-2 border-dashed border-accent/50 pl-3">
                  <div className="flex items-center gap-2">
                    {pinIndex >= 0 && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent font-mono text-[10px] text-white">
                        {pinIndex + 1}
                      </span>
                    )}
                    <PersonAvatar person={note.author} size={20} />
                    <span className="truncate font-serif text-sm text-accent">
                      {note.author.display_name ?? t('critique.anonymous')}
                    </span>
                    <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.18em] text-ink-muted">
                      {timeAgo(note.created_at, language)}
                    </span>
                  </div>
                  <p className="break-words font-serif text-sm text-ink">{note.body}</p>
                  {replies.map((r) => (
                    <div key={r.id} className="ml-4 border-l border-line pl-3">
                      <span className="font-serif text-xs text-accent">{r.author.display_name ?? t('critique.anonymous')}</span>
                      <p className="break-words text-sm text-ink">{r.body}</p>
                    </div>
                  ))}
                  {replyTo === note.id ? (
                    <div className="ml-4 flex gap-2">
                      <input
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        maxLength={NOTE_BODY_MAX}
                        className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-2 py-1 text-sm text-ink outline-none focus:border-primary/60"
                      />
                      <button type="button" onClick={() => addReply(note.id)} className="rounded-full bg-primary px-3 py-1 text-xs text-white">
                        {t('notes.send')}
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setReplyTo(note.id)} className="ml-4 text-xs text-ink-muted underline">
                      {t('notes.reply')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="hairline" />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={NOTE_BODY_MAX}
          rows={2}
          placeholder={t('notes.placeholder')}
          className="w-full resize-none rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPinMode((v) => !v);
              if (pinMode) setAnchor(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${pinMode ? 'border-accent text-accent' : 'border-line text-ink-muted'}`}
          >
            <MapPin size={12} /> {pinMode ? (anchor ? t('notes.pinned') : t('notes.anchorHint')) : t('notes.pin')}
          </button>
          <button type="button" onClick={addNote} disabled={sending || !body.trim()} className="ml-auto rounded-full bg-primary px-4 py-1.5 text-xs text-white disabled:opacity-50">
            {t('notes.send')}
          </button>
        </div>
        {error && <p className="text-xs text-red-500">{t('notes.error')}</p>}
      </section>
    </div>
  );
}
