'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { skillLabelKey } from '@/lib/i18n';
import { scoreColor } from '@/lib/score-color';
import { COMMUNITY_CRITIQUE_MAX_CHARS } from '@/lib/schemas';
import { RUBRIC, formatAverage, type RatingDraft } from '@/lib/community-works';
import { rateWork } from '@/lib/community-works-client';

const START: RatingDraft = { anatomy: 5, pose: 5, line: 5, color: 5, light: 5, detail: 5 };

/**
 * Ocena pracy: 6 suwaków 1–10 (rubryka mentora) + krytyka w dwóch polach
 * „mocne strony” / „do przemyślenia” (plan §15 #2 — struktura zamiast „ładne!”).
 * Ocena jest jednorazowa, więc przed wysłaniem pokazujemy średnią.
 */
export function RatingForm({ workId, onRated }: { workId: string; onRated: () => void }) {
  const { t, language } = useI18n();
  const [scores, setScores] = useState<RatingDraft>(START);
  const [strengths, setStrengths] = useState('');
  const [toConsider, setToConsider] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const avg = RUBRIC.reduce((sum, k) => sum + scores[k], 0) / RUBRIC.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await rateWork(workId, scores, { strengths, toConsider });
      onRated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('critique.rateError'));
      setSaving(false);
    }
  }

  const field =
    'w-full resize-none rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60';

  return (
    <form onSubmit={submit} className="paper-section space-y-5 rounded-3xl border border-line bg-surface/70 p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-2xl text-ink">{t('critique.rateTitle')}</h2>
        <span className="display-serif text-3xl text-ink" aria-live="polite">
          {formatAverage(avg, language)}
        </span>
      </div>
      <p className="text-xs text-ink-muted">{t('critique.rateHint')}</p>

      <div className="space-y-3">
        {RUBRIC.map((key) => (
          <label key={key} className="block space-y-1">
            <span className="flex items-baseline justify-between text-xs">
              <span className="text-ink-muted">{t(skillLabelKey(key))}</span>
              <span className="font-mono text-ink">{scores[key]}/10</span>
            </span>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={scores[key]}
              disabled={saving}
              onChange={(e) => setScores((s) => ({ ...s, [key]: Number(e.target.value) }))}
              className="w-full"
              style={{ accentColor: scoreColor(scores[key]) }}
            />
          </label>
        ))}
      </div>

      <div className="hairline" />

      <label className="block space-y-1.5">
        <span className="text-xs text-ink">{t('critique.strengths')}</span>
        <textarea
          rows={2}
          value={strengths}
          maxLength={COMMUNITY_CRITIQUE_MAX_CHARS}
          disabled={saving}
          onChange={(e) => setStrengths(e.target.value)}
          placeholder={t('critique.strengthsPlaceholder')}
          className={field}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs text-ink">{t('critique.toConsider')}</span>
        <textarea
          rows={2}
          value={toConsider}
          maxLength={COMMUNITY_CRITIQUE_MAX_CHARS}
          disabled={saving}
          onChange={(e) => setToConsider(e.target.value)}
          placeholder={t('critique.toConsiderPlaceholder')}
          className={field}
        />
      </label>

      {error && <p className="text-xs text-accent">{error}</p>}

      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-ink-muted">{t('critique.rateOnce')}</span>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {saving && <Loader2 size={14} className="animate-spin" />}
          {t('critique.rateSubmit')}
        </button>
      </div>
    </form>
  );
}
