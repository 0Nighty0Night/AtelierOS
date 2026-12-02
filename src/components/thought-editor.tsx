'use client';

import { useEffect, useState } from 'react';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import {
  Thought,
  THOUGHT_MAX_LENGTH,
  loadMyThought,
  publishThought,
  removeThought,
  thoughtExpired,
  thoughtRemainingLabel,
} from '@/lib/thoughts-client';

/**
 * Własna myśl na stronie profilu: publikacja, podgląd z countdownem, usuwanie.
 * Ten sam wpis pokazuje się znajomym w pasku znajomych.
 */
export function ThoughtEditor() {
  const { user } = useSession();
  const { t, language } = useI18n();

  const [thought, setThought] = useState<Thought | null>(null);
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    loadMyThought().then((result) => {
      if (cancelled) return;
      setThought(result);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const active = thought && !thoughtExpired(thought, now) ? thought : null;

  async function publish() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    const created = await publishThought(text);
    if (created) {
      setThought(created);
      setDraft('');
    } else {
      setError(t('thoughts.publishError'));
    }
    setBusy(false);
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const ok = await removeThought();
    if (ok) setThought(null);
    else setError(t('thoughts.deleteError'));
    setBusy(false);
  }

  return (
    <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl text-ink">
          {t('thoughts.sectionTitle')}
        </h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
          24h
        </span>
      </div>
      <p className="text-xs text-ink-muted">{t('thoughts.hint')}</p>

      {!loaded ? (
        <p className="text-xs text-ink-muted">{t('common.loading')}</p>
      ) : active ? (
        <div className="rounded-2xl border border-line bg-surface-2/40 p-4">
          <div className="flex items-start gap-2">
            <span className="text-sm leading-none">💭</span>
            <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {active.content}
            </p>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              aria-label={t('thoughts.delete')}
              title={t('thoughts.delete')}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-muted transition hover:border-accent/50 hover:bg-accent/10 hover:text-accent disabled:opacity-40"
            >
              {busy ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Trash2 size={12} strokeWidth={1.75} />
              )}
            </button>
          </div>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/70">
            {thoughtRemainingLabel(active, language, now)}
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            publish();
          }}
          className="space-y-2"
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            maxLength={THOUGHT_MAX_LENGTH}
            placeholder={t('thoughts.composerPlaceholder')}
            className="w-full resize-none rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-ink-muted/70">
              {draft.length}/{THOUGHT_MAX_LENGTH}
            </span>
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {busy ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Send size={13} strokeWidth={2} />
              )}
              {busy ? t('thoughts.publishing') : t('thoughts.publish')}
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-xs text-accent">{error}</p>}
    </section>
  );
}
