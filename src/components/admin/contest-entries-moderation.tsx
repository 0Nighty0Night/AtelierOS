'use client';

import { useCallback, useEffect, useState } from 'react';
import { Award, Ban, RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import type { ContestEntry, ResultsState } from '@/lib/contests';
import { adminLoadContestEntries, adminModerateEntry } from '@/lib/contests-client';

type Notify = (kind: 'ok' | 'error', text: string) => void;

const btn =
  'inline-flex items-center gap-1 rounded-full border border-line bg-surface-2/60 px-3 py-1 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40';

const PAGE = 24;

interface Board {
  entries: ContestEntry[];
  state: ResultsState;
  total: number;
  valid: number;
  eligible: number;
  nextOffset: number | null;
}

/**
 * Lista zgłoszeń dla admina: pełny ranking (także prace z za małą liczbą ocen),
 * dyskwalifikacja z powodem zamiast kasowania, przywracanie i wyróżnienia jury.
 */
export function ContestEntriesModeration({ contestId, notify }: { contestId: string; notify: Notify }) {
  const { t } = useI18n();
  const [board, setBoard] = useState<Board | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async (limit = PAGE) => {
    const r = await adminLoadContestEntries(contestId, 0, limit);
    if (r.ok && r.data) setBoard(r.data);
    else notify('error', r.error ?? t('admin.actionError'));
  }, [contestId, notify, t]);

  useEffect(() => {
    let off = false;
    adminLoadContestEntries(contestId, 0, PAGE).then((r) => {
      if (!off && r.ok && r.data) setBoard(r.data);
    });
    return () => {
      off = true;
    };
  }, [contestId]);

  async function more() {
    if (!board || board.nextOffset === null) return;
    setBusy(true);
    const r = await adminLoadContestEntries(contestId, board.nextOffset, PAGE);
    setBusy(false);
    if (r.ok && r.data) {
      const page = r.data;
      setBoard((b) => (b ? { ...page, entries: [...b.entries, ...page.entries] } : page));
    }
  }

  async function moderate(id: string, body: { disqualified?: boolean; reason?: string; award?: string }) {
    setBusy(true);
    const r = await adminModerateEntry(id, body);
    setBusy(false);
    notify(r.ok ? 'ok' : 'error', r.ok ? t('contests.admin.modSaved') : (r.error ?? t('admin.actionError')));
    // przeładuj tyle, ile już widać — dyskwalifikacja zmienia ranking całej listy
    if (r.ok) await reload(Math.min(48, Math.max(PAGE, board?.entries.length ?? PAGE)));
  }

  if (!board) return <p className="text-xs text-ink-muted">…</p>;
  if (board.total === 0) return <p className="text-xs text-ink-muted">{t('contests.admin.modEmpty')}</p>;

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-ink-muted">
        {t('contests.admin.modSummary', { total: board.total, valid: board.valid, eligible: board.eligible })}
      </p>
      <ul className="divide-y divide-line/50">
        {board.entries.map((e) => (
          <li key={e.id} className={`flex flex-wrap items-center gap-3 py-2 text-xs ${e.disqualified ? 'opacity-60' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-ink">
                {e.rank !== null && <span className="mr-1 font-mono text-primary">#{e.rank}</span>}
                {e.title || '—'}
                <span className="text-ink-muted"> · {e.author.display_name ?? '—'}</span>
                {e.is_winner && <span className="ml-1 text-primary">★</span>}
              </p>
              <p className="font-mono text-[10px] text-ink-muted">
                {t('contests.admin.modStats', {
                  votes: e.vote_count ?? 0,
                  avg: e.avg_stars?.toFixed(2) ?? '—',
                  score: e.score?.toFixed(2) ?? '—',
                })}
                {e.votes_needed ? ` · ${t('contests.admin.modNeeds', { count: e.votes_needed })}` : ''}
                {e.award ? ` · 🏅 ${e.award}` : ''}
              </p>
              {e.disqualified && (
                <p className="text-[10px] text-accent">
                  {t('contests.admin.modDisqualified', { reason: e.disqualified_reason || '—' })}
                </p>
              )}
            </div>
            <button
              type="button"
              className={btn}
              disabled={busy}
              onClick={() => {
                const v = window.prompt(t('contests.admin.modAwardPrompt'), e.award ?? '');
                if (v !== null) moderate(e.id, { award: v.trim().slice(0, 60) });
              }}
            >
              <Award size={12} /> {t('contests.admin.modAward')}
            </button>
            {e.disqualified ? (
              <button type="button" className={btn} disabled={busy} onClick={() => moderate(e.id, { disqualified: false })}>
                <RotateCcw size={12} /> {t('contests.admin.modRestore')}
              </button>
            ) : (
              <button
                type="button"
                className={btn}
                disabled={busy}
                onClick={() => {
                  const reason = window.prompt(t('contests.admin.modReasonPrompt'), '');
                  if (reason !== null) moderate(e.id, { disqualified: true, reason: reason.trim().slice(0, 300) });
                }}
              >
                <Ban size={12} /> {t('contests.admin.modDisqualify')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {board.nextOffset !== null && (
        <button type="button" className={btn} disabled={busy} onClick={more}>
          {t('contests.admin.modMore')}
        </button>
      )}
    </div>
  );
}
