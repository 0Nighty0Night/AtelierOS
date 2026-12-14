'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import type { SkillKey } from '@/lib/types';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import {
  MINUTES_MAX,
  NOTE_MAX,
  todayIso,
  validatePracticeDraft,
  type PracticeDraft,
  type PracticeErrorCode,
  type PracticeInsert,
  type PracticeSession,
} from '@/lib/practice';
import { fileToDataUrl } from '@/lib/photo-upload';
import { insertPracticeSession } from '@/lib/practice-client';

/**
 * Modal „Nowy wpis" dla dziennika praktyki. Renderowany przez
 * `createPortal` do `document.body` — tak samo jak szufladka
 * `StudioRail` — żeby `fixed` overlay nie wpadał w stacking context
 * `<main>` z `AuthGate`.
 *
 * Komponent celowo NIE ma trybu edycji: wpis to zdarzenie („co
 * zrobiłem w dany dzień"), więc poprawianie historii mijałoby się z
 * celem. Zmiana = usuń i dodaj od nowa.
 *
 * Walidacja idzie przez `validatePracticeDraft` (źródło prawdy:
 * `src/lib/practice.ts`), a mapowanie `code → klucz i18n` siedzi
 * w `ERROR_KEY` poniżej. Dzięki temu formularz pokazuje JEDEN
 * komunikat naraz — tak jak onboarding profilu rysunku.
 */

const ERROR_KEY: Record<PracticeErrorCode, TranslationKey> = {
  date: 'practice.errorDate',
  minutes: 'practice.errorMinutes',
  skills: 'practice.errorSkills',
  note: 'practice.errorNote',
  mood: 'practice.errorMood',
};

interface PracticeFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: (session: PracticeSession) => void;
}

export function PracticeForm({ open, onClose, onSaved }: PracticeFormProps) {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);

  const [date, setDate] = useState(todayIso());
  const [minutes, setMinutes] = useState<number>(25);
  const [skillIds, setSkillIds] = useState<SkillKey[]>([]);
  const [mood, setMood] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<PracticeErrorCode | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Portal możemy otworzyć dopiero po mount — `document` nie istnieje w SSR.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset przy każdym otwarciu — modal jest jeden, więc stan z poprzedniej
  // sesji nie może „wyciekać" do nowego wpisu.
  useEffect(() => {
    if (!open) return;
    setDate(todayIso());
    setMinutes(25);
    setSkillIds([]);
    setMood(null);
    setNote('');
    setSaving(false);
    setErrorKey(null);
    setSubmitError(null);
  }, [open]);

  // Escape zamyka modal — spójne z innymi dialogami w projekcie.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open || !mounted) return null;

  const today = todayIso();

  function toggleSkill(key: SkillKey) {
    setSkillIds((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleSave() {
    if (saving) return;
    setSubmitError(null);

    const draft: PracticeDraft = {
      date,
      minutes,
      skill_ids: skillIds,
      note: note.trim(),
      mood,
    };

    const err = validatePracticeDraft(draft);
    if (err) {
      setErrorKey(err.code);
      return;
    }
    setErrorKey(null);
    setSaving(true);

    try {
      const insert: PracticeInsert = {
        date: draft.date,
        minutes: draft.minutes,
        skill_ids: draft.skill_ids,
        note: draft.note.length > 0 ? draft.note : null,
        mood: draft.mood,
        image_data: photo,
      };
      const saved = await insertPracticeSession(insert);
      onSaved(saved);
      onClose();
    } catch (e) {
      console.error('[practice-form] save failed', e);
      setSubmitError(t('practice.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={onClose}
        disabled={saving}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm disabled:cursor-not-allowed"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="practice-form-title"
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-line bg-surface ink-shadow"
      >
        <header className="flex shrink-0 items-start justify-between gap-2 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <p className="eyebrow">{t('practice.module')}</p>
            <h2
              id="practice-form-title"
              className="mt-1 font-serif text-2xl text-ink"
            >
              {t('practice.new')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t('common.close')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink disabled:opacity-40"
          >
            <X size={14} strokeWidth={2} />
          </button>
        </header>

        <span className="hairline mx-5" />

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {errorKey && (
            <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
              <strong className="text-accent">{t('common.errorLabel')}:</strong>{' '}
              {t(ERROR_KEY[errorKey])}
            </div>
          )}
          {submitError && (
            <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
              {submitError}
            </div>
          )}

          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
              {t('practice.fields.date')}
            </span>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-surface/80 px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
            />
          </label>

          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
              {t('practice.fields.minutes')}
            </span>
            <input
              type="number"
              min={1}
              max={MINUTES_MAX}
              step={1}
              value={Number.isFinite(minutes) ? minutes : ''}
              onChange={(e) => {
                const n = Number(e.target.value);
                setMinutes(Number.isFinite(n) ? Math.trunc(n) : 0);
              }}
              className="mt-1.5 w-full rounded-xl border border-line bg-surface/80 px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
            />
          </label>

          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
              {t('practice.fields.skills')}
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEFAULT_SKILLS.map((s) => {
                const active = skillIds.includes(s.key);
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSkill(s.key)}
                    className={[
                      'rounded-full border px-3 py-1.5 text-xs transition',
                      active
                        ? 'border-primary bg-primary/15 text-ink'
                        : 'border-line bg-surface-2/40 text-ink-muted hover:text-ink',
                    ].join(' ')}
                  >
                    {t(`skill.${s.key}` as TranslationKey)}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] leading-snug text-ink-muted/80">
              {t('practice.skillsHint')}
            </p>
          </div>

          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
              {t('practice.fields.mood')}
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5].map((m) => {
                const active = mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMood(active ? null : m)}
                    className={[
                      'rounded-full border px-3 py-1.5 text-xs transition',
                      active
                        ? 'border-primary bg-primary/15 text-ink'
                        : 'border-line bg-surface-2/40 text-ink-muted hover:text-ink',
                    ].join(' ')}
                  >
                    {t(`practice.mood.${m}` as TranslationKey)}
                  </button>
                );
              })}
              {mood !== null && (
                <button
                  type="button"
                  onClick={() => setMood(null)}
                  className="rounded-full border border-line bg-surface-2/40 px-3 py-1.5 text-xs text-ink-muted transition hover:text-ink"
                >
                  {t('practice.moodClear')}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {photo ? (
              <div className="relative w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="max-h-40 rounded-xl border border-line object-contain" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="mt-1 text-xs text-ink-muted underline"
                >
                  {t('photo.remove')}
                </button>
              </div>
            ) : (
              <label className="inline-flex cursor-pointer items-center rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted hover:text-ink">
                {t('photo.add')}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      setPhoto(await fileToDataUrl(file));
                    } catch {
                      setSubmitError(t('photo.error'));
                    }
                  }}
                />
              </label>
            )}
          </div>

          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
              {t('practice.fields.note')}
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={NOTE_MAX}
              placeholder={t('practice.fields.notePlaceholder')}
              className="mt-1.5 w-full resize-none rounded-xl border border-line bg-surface/80 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
            />
            <span className="mt-1 block text-right font-mono text-[10px] text-ink-muted/70">
              {note.length} / {NOTE_MAX}
            </span>
          </label>
        </div>

        <footer className="flex shrink-0 justify-end gap-2 border-t border-line/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40"
          >
            <X size={12} strokeWidth={2} />
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {saving ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Check size={12} strokeWidth={2.5} />
            )}
            {saving ? t('practice.saving') : t('practice.save')}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}
