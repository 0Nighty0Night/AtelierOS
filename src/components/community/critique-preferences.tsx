'use client';

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

/**
 * Podpowiedzi medium. Zapisujemy identyfikator (filtr działa niezależnie od
 * języka), a pokazujemy tłumaczenie; własny wpis zostaje, jak go wpisano.
 */
export const MEDIUM_SUGGESTIONS = [
  'digital', 'pencil', 'ink', 'watercolor', 'gouache', 'acrylic', 'oil', 'pastel', 'charcoal', 'sculpture',
] as const;

export function mediumLabel(t: (k: TranslationKey) => string, value: string): string {
  const id = value.trim().toLowerCase();
  return (MEDIUM_SUGGESTIONS as readonly string[]).includes(id) ? t(`medium.${id}` as TranslationKey) : value;
}

/**
 * Ustawienia wariantu Community (plan §13): domyślna dostępność nowej pracy
 * do krytyki i preferowane medium. Oba pola klient edytuje sam (0034).
 */
export function CritiquePreferences() {
  const { t } = useI18n();
  const { user } = useSession();
  const [open, setOpen] = useState(true);
  const [medium, setMedium] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    if (!user) return;
    createClient()
      .from('profiles')
      .select('critique_default_open, preferred_medium')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setOpen(data.critique_default_open !== false);
        setMedium(data.preferred_medium ?? '');
      });
  }, [user]);

  async function save(next: { open?: boolean; medium?: string }) {
    if (!user) return;
    setStatus('saving');
    const { error } = await createClient()
      .from('profiles')
      .update({
        critique_default_open: next.open ?? open,
        preferred_medium: (next.medium ?? medium).trim().slice(0, 40) || null,
      })
      .eq('id', user.id);
    setStatus(error ? 'error' : 'saved');
  }

  return (
    <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
      <div className="flex items-center gap-2">
        <Users size={16} className="text-primary" strokeWidth={1.75} />
        <h2 className="font-serif text-2xl text-ink">{t('critique.settingsTitle')}</h2>
      </div>
      <p className="text-sm text-ink-muted">{t('critique.settingsDesc')}</p>

      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={open}
          onChange={(e) => {
            setOpen(e.target.checked);
            save({ open: e.target.checked });
          }}
          className="mt-1 h-4 w-4 accent-[var(--c-primary)]"
        />
        <span>
          <span className="block text-sm text-ink">{t('critique.defaultOpen')}</span>
          <span className="block text-xs text-ink-muted">{t('critique.defaultOpenHint')}</span>
        </span>
      </label>

      <div className="space-y-1.5">
        <label htmlFor="preferred-medium" className="block text-xs text-ink-muted">
          {t('critique.preferredMedium')}
        </label>
        <input
          id="preferred-medium"
          list="medium-suggestions"
          value={medium}
          maxLength={40}
          onChange={(e) => setMedium(e.target.value)}
          onBlur={() => save({})}
          className="w-full max-w-xs rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
        />
        <datalist id="medium-suggestions">
          {MEDIUM_SUGGESTIONS.map((m) => (
            <option key={m} value={m} label={t(`medium.${m}`)} />
          ))}
        </datalist>
      </div>

      <p aria-live="polite" className="text-xs text-ink-muted">
        {status === 'saved' && t('critique.saved')}
        {status === 'error' && t('critique.saveError')}
      </p>
    </section>
  );
}

/** „Twoje atelier” — w obu wariantach; zmiana w v2.0 przez kontakt (plan §11.2). */
export function AtelierInfo() {
  const { t } = useI18n();
  const { workspaceMode } = useSession();
  if (!workspaceMode) return null;
  return (
    <section className="space-y-2 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
      <p className="eyebrow">{t('workspace.settingsEyebrow')}</p>
      <h2 className="font-serif text-2xl text-ink">{t(`workspace.${workspaceMode}.name`)}</h2>
      <p className="text-sm text-ink-muted">{t(`workspace.${workspaceMode}.desc`)}</p>
      <p className="text-xs text-ink-muted">{t('workspace.oneTime')}</p>
    </section>
  );
}
