'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  'digital',
  'pencil',
  'ink',
  'watercolor',
  'gouache',
  'acrylic',
  'oil',
  'pastel',
  'charcoal',
  'sculpture',
] as const;

export function mediumLabel(
  t: (k: TranslationKey) => string,
  value: string
): string {
  const id = value.trim().toLowerCase();
  return (MEDIUM_SUGGESTIONS as readonly string[]).includes(id)
    ? t(`medium.${id}` as TranslationKey)
    : value;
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
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );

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
        <h2 className="font-serif text-2xl text-ink">
          {t('critique.settingsTitle')}
        </h2>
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
          <span className="block text-sm text-ink">
            {t('critique.defaultOpen')}
          </span>
          <span className="block text-xs text-ink-muted">
            {t('critique.defaultOpenHint')}
          </span>
        </span>
      </label>

      <div className="space-y-1.5">
        <label
          htmlFor="preferred-medium"
          className="block text-xs text-ink-muted"
        >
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

/** „Twoje atelier” — pokazuje wariant konta i pozwala go zmienić raz na 7 dni (postęp zostaje). */
export function AtelierInfo() {
  const { t, language } = useI18n();
  const { workspaceMode, user } = useSession();
  const [changedAt, setChangedAt] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  // Kolumny może jeszcze nie być w bazie (migracja niezastosowana) — wtedy brak blokady w UI.
  useEffect(() => {
    if (!user) return;
    createClient()
      .from('profiles')
      .select('workspace_mode_changed_at')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (!err)
          setChangedAt(
            (data as { workspace_mode_changed_at?: string | null } | null)
              ?.workspace_mode_changed_at ?? null
          );
      });
  }, [user]);

  if (!workspaceMode) return null;
  const target = workspaceMode === 'mentor' ? 'community' : 'mentor';
  const nextAt = changedAt
    ? new Date(new Date(changedAt).getTime() + 7 * 864e5)
    : null;
  const locked = nextAt !== null && nextAt.getTime() > now;

  async function doSwitch() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: target }),
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(typeof data?.error === 'string' ? data.error : t('wsw.error'));
      if (typeof data?.nextChangeAt === 'string')
        setChangedAt(
          new Date(
            new Date(data.nextChangeAt).getTime() - 7 * 864e5
          ).toISOString()
        );
    } catch {
      setError(t('wsw.error'));
    }
    setBusy(false);
    setConfirming(false);
  }

  return (
    <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
      <p className="eyebrow">{t('workspace.settingsEyebrow')}</p>
      <h2 className="font-serif text-2xl text-ink">
        {t(`workspace.${workspaceMode}.name`)}
      </h2>
      <p className="text-sm text-ink-muted">
        {t(`workspace.${workspaceMode}.desc`)}
      </p>
      <p className="text-xs text-ink-muted">{t('wsw.intro')}</p>
      {locked && nextAt ? (
        <p className="text-xs text-ink">
          {t('wsw.nextAt')}{' '}
          {new Intl.DateTimeFormat(language === 'pl' ? 'pl-PL' : 'en-GB', {
            dateStyle: 'long',
          }).format(nextAt)}
          .
        </p>
      ) : confirming ? (
        <div className="space-y-3 rounded-2xl border border-line bg-canvas/60 p-4">
          <p className="text-sm text-ink">
            {t(
              target === 'mentor' ? 'wsw.confirmMentor' : 'wsw.confirmCommunity'
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={doSwitch}
              className="rounded-full bg-primary px-4 py-2 text-sm text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {busy ? t('wsw.working') : t('wsw.confirm')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
              className="rounded-full border border-line px-4 py-2 text-sm text-ink-muted transition hover:text-ink"
            >
              {t('wsw.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="rounded-full border border-primary/50 px-4 py-2 text-sm text-primary transition hover:bg-primary hover:text-white"
        >
          {t(target === 'mentor' ? 'wsw.toMentor' : 'wsw.toCommunity')}
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs text-accent">
          {error}
        </p>
      )}

      <div className="space-y-1 border-t border-line pt-3">
        <p className="text-sm text-ink">{t('wsw.myWorks')}</p>
        <p className="text-xs text-ink-muted">{t('wsw.myWorksHint')}</p>
        <Link
          href="/profile#works"
          className="inline-block text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('wsw.myWorksLink')}
        </Link>
      </div>
    </section>
  );
}
