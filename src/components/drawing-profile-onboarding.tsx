'use client';

/**
 * Kreator profilu rysunku — 5 kroków (środki → tematy → styl → doświadczenie
 * → cele). Wielokrotnego użytku:
 *
 *   - `variant="fullscreen"` (domyślny) — panel onboardingu w /chat,
 *   - `variant="inline"` — kompaktowa wersja do osadzenia w Ustawieniach.
 *
 * Zapis robi `saveDrawingProfileInDb` z `markComplete: true`. „Pomiń na razie”
 * też oznacza profil jako ukończony, ale z pustymi polami — dzięki temu
 * `buildDrawingProfilePrompt` powie modelowi „nie wiem nic, dopytaj” zamiast
 * zakładać cokolwiek o użytkowniku.
 */

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import {
  DrawingProfile,
  DRAWING_MAX_GOALS,
  DRAWING_MAX_MEDIA,
  DRAWING_MAX_STYLE_NOTES,
  DRAWING_MAX_SUBJECTS,
  drawingIdsForGroup,
  drawingOptionKey,
} from '@/lib/drawing-profile';
import { saveDrawingProfileInDb } from '@/lib/profile-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

type Step = 'media' | 'subjects' | 'style' | 'experience' | 'goals';

const STEP_ORDER: readonly Step[] = [
  'media',
  'subjects',
  'style',
  'experience',
  'goals',
];

export interface DrawingProfileOnboardingProps {
  initial: DrawingProfile;
  onComplete: (saved: DrawingProfile) => void;
  /** 'fullscreen' (domyślny) — onboarding mentora; 'inline' — sekcja Ustawień. */
  variant?: 'fullscreen' | 'inline';
}

function stepTitleKey(step: Step): TranslationKey {
  switch (step) {
    case 'media':
      return 'drawingProfile.stepMedia';
    case 'subjects':
      return 'drawingProfile.stepSubjects';
    case 'style':
      return 'drawingProfile.stepStyle';
    case 'experience':
      return 'drawingProfile.stepExperience';
    case 'goals':
      return 'drawingProfile.stepGoals';
  }
}

function stepHintKey(step: Step): TranslationKey {
  switch (step) {
    case 'media':
      return 'drawingProfile.stepMediaHint';
    case 'subjects':
      return 'drawingProfile.stepSubjectsHint';
    case 'style':
      return 'drawingProfile.stepStyleHint';
    case 'experience':
      return 'drawingProfile.stepExperienceHint';
    case 'goals':
      return 'drawingProfile.stepGoalsHint';
  }
}

function stepMax(step: Step): number {
  switch (step) {
    case 'media':
      return DRAWING_MAX_MEDIA;
    case 'subjects':
      return DRAWING_MAX_SUBJECTS;
    case 'goals':
      return DRAWING_MAX_GOALS;
    case 'style':
    case 'experience':
      return 1;
  }
}

export function DrawingProfileOnboarding({
  initial,
  onComplete,
  variant = 'fullscreen',
}: DrawingProfileOnboardingProps) {
  const { t } = useI18n();
  const [stepIdx, setStepIdx] = useState(0);
  const [draft, setDraft] = useState<DrawingProfile>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = STEP_ORDER.length;
  const step = STEP_ORDER[stepIdx];
  const isLast = stepIdx === total - 1;
  const fullscreen = variant === 'fullscreen';

  const containerClass = fullscreen
    ? 'mx-auto flex h-[calc(100dvh-9rem)] w-full max-w-2xl flex-col gap-4 sm:h-[calc(100dvh-13rem)] sm:gap-6'
    : 'mx-auto flex w-full max-w-2xl flex-col gap-4 sm:gap-6';
  const cardClass = fullscreen
    ? 'flex-1 overflow-y-auto rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-6'
    : 'rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-6';

  const canAdvance = useMemo(() => {
    switch (step) {
      case 'media':
        return draft.media.length > 0;
      case 'subjects':
        return draft.subjects.length > 0;
      case 'style':
        return !!draft.style;
      case 'experience':
        return !!draft.experience;
      case 'goals':
        return draft.goals.length > 0;
    }
  }, [step, draft]);

  function toggleArray(
    key: 'media' | 'subjects' | 'goals',
    id: string,
    max: number
  ) {
    setDraft((prev) => {
      const arr = prev[key];
      if (arr.includes(id)) {
        return { ...prev, [key]: arr.filter((x) => x !== id) };
      }
      if (arr.length >= max) return prev;
      return { ...prev, [key]: [...arr, id] };
    });
  }

  function setSingle(key: 'style' | 'experience', id: string) {
    setDraft((prev) => ({ ...prev, [key]: prev[key] === id ? null : id }));
  }

  function isSelected(id: string): boolean {
    switch (step) {
      case 'media':
        return draft.media.includes(id);
      case 'subjects':
        return draft.subjects.includes(id);
      case 'style':
        return draft.style === id;
      case 'experience':
        return draft.experience === id;
      case 'goals':
        return draft.goals.includes(id);
    }
  }

  function onToggle(id: string) {
    const max = stepMax(step);
    if (step === 'media' || step === 'subjects' || step === 'goals') {
      toggleArray(step, id, max);
    } else {
      setSingle(step, id);
    }
  }

  async function persist(markComplete: boolean, skip: boolean) {
    setSaving(true);
    setError(null);
    try {
      const payload: DrawingProfile = skip
        ? { ...draft, completed: true }
        : draft;
      const saved = await saveDrawingProfileInDb(payload, { markComplete });
      onComplete(saved);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t('drawingProfile.saveError')
      );
    } finally {
      setSaving(false);
    }
  }

  function finish() {
    persist(true, false);
  }

  function skip() {
    // Pusty profil z completed=true — mentor dostanie sygnał „nie wiem nic,
    // dopytaj”. Bez tego użytkownik zobaczyłby panel przy każdym wejściu.
    persist(true, true);
  }

  const optionIds = drawingIdsForGroup(step);

  return (
    <div className={containerClass}>
      <header className="space-y-3 text-center">
        {fullscreen && (
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full sm:h-16 sm:w-16"
            style={{
              background:
                'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
              boxShadow:
                '0 0 60px color-mix(in srgb, var(--c-primary) 40%, transparent)',
            }}
          >
            <Sparkles size={24} className="text-white" strokeWidth={1.4} />
          </div>
        )}
        <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-ink-muted">
          {t('drawingProfile.onboardingEyebrow')}
        </p>
        <h1 className="font-serif text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {t('drawingProfile.onboardingTitle')}
        </h1>
        <p className="mx-auto max-w-lg text-xs leading-relaxed text-ink-muted sm:text-sm">
          {t('drawingProfile.onboardingDesc')}
        </p>
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">
          {t('drawingProfile.step', { n: stepIdx + 1, total })}
        </p>
      </header>

      <div className={cardClass}>
        <div className="space-y-1">
          <h2 className="font-serif text-lg text-ink sm:text-xl">
            {t(stepTitleKey(step))}
          </h2>
          <p className="text-xs text-ink-muted sm:text-sm">
            {step === 'goals'
              ? t('drawingProfile.stepGoalsHint', { max: DRAWING_MAX_GOALS })
              : t(stepHintKey(step))}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {optionIds.map((id) => {
            const active = isSelected(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggle(id)}
                disabled={saving}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition disabled:opacity-50',
                  active
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-surface-2/50 text-ink-muted hover:border-primary/40 hover:text-ink',
                ].join(' ')}
              >
                {active && <Check size={11} strokeWidth={2.5} />}
                {t(drawingOptionKey(step, id))}
              </button>
            );
          })}
        </div>

        {step === 'style' && (
          <div className="mt-5 space-y-1.5">
            <label className="block text-xs text-ink-muted">
              {t('drawingProfile.styleNotesLabel')}
            </label>
            <textarea
              value={draft.styleNotes ?? ''}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  styleNotes: e.target.value.slice(0, DRAWING_MAX_STYLE_NOTES),
                }))
              }
              rows={2}
              maxLength={DRAWING_MAX_STYLE_NOTES}
              placeholder={t('drawingProfile.styleNotesPlaceholder')}
              disabled={saving}
              className="w-full resize-none rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-sm text-ink placeholder:text-ink-muted outline-none focus:border-primary/60 disabled:opacity-50"
            />
          </div>
        )}

        {error && <p className="mt-3 text-xs text-accent">{error}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          disabled={stepIdx === 0 || saving}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/50 px-4 py-2 text-xs text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-30"
        >
          <ArrowLeft size={12} strokeWidth={2} />
          {t('drawingProfile.back')}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={skip}
            disabled={saving}
            className="rounded-full px-3 py-2 text-xs text-ink-muted underline-offset-4 transition hover:text-ink hover:underline disabled:opacity-40"
          >
            {t('drawingProfile.skip')}
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={finish}
              disabled={saving || !canAdvance}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              <Sparkles size={12} strokeWidth={2} />
              {saving
                ? t('drawingProfile.saving')
                : t('drawingProfile.finish')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(total - 1, i + 1))}
              disabled={saving || !canAdvance}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {t('drawingProfile.next')}
              <ArrowRight size={12} strokeWidth={2} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
