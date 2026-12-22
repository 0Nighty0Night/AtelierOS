'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Sparkles, Users } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { Ornament } from '@/components/atoms/ornament';
import { useI18n } from '@/lib/i18n/context';
import { afterOnboarding, type WorkspaceMode } from '@/lib/workspace';

const OPTIONS = [
  { mode: 'mentor', Icon: Sparkles },
  { mode: 'community', Icon: Users },
] as const;

/**
 * „Wybierz swoje atelier” (plan §11.2) — młodszy brat
 * `DrawingProfileOnboarding`: dwie karty zamiast kroków, ten sam wzorzec
 * (`aria-pressed`, blokada przy zapisie). Wybór jest jednorazowy.
 */
export function ChooseAtelier() {
  const { t } = useI18n();
  const router = useRouter();
  const { refreshModeration, account } = useSession();
  // Both AI providers allow only adults.
  const minor = account?.status === 'ok' && !account.adult;
  const [choice, setChoice] = useState<WorkspaceMode | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!choice) return;
    setSaving(true);
    setError(null);
    // Read before the save: AuthGate also navigates once the choice is stored.
    const target = afterOnboarding(window.location.search);
    try {
      const res = await fetch('/api/onboarding/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: choice }),
      });
      // 409 = wybrane wcześniej (np. w drugiej karcie) — po prostu odświeżamy.
      if (!res.ok && res.status !== 409) throw new Error();
      await refreshModeration();
      router.replace(target);
    } catch {
      setError(t('workspace.error'));
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6 sm:py-10">
      <header className="space-y-3 text-center">
        <p className="eyebrow justify-center">{t('workspace.eyebrow')}</p>
        <h1 className="display-serif text-4xl text-ink sm:text-5xl">
          {t('workspace.title')}
        </h1>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-ink-muted">
          {t('workspace.lead')}
        </p>
      </header>

      <div role="radiogroup" aria-label={t('workspace.title')} className="grid gap-4 sm:grid-cols-2">
        {OPTIONS.map(({ mode, Icon }) => {
          const active = choice === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={saving || (minor && mode === 'mentor')}
              onClick={() => setChoice(mode)}
              className={[
                'card-atelier paper-section relative flex flex-col gap-4 border p-6 text-left transition disabled:opacity-60',
                active
                  ? 'border-primary bg-primary/5 ink-shadow'
                  : 'border-line bg-surface/70 hover:border-primary/40',
              ].join(' ')}
            >
              <span className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-primary">
                  <Icon size={18} strokeWidth={1.5} />
                </span>
                {active && <Check size={16} className="text-primary" strokeWidth={2.25} />}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">
                Atelier OS · {t(`workspace.${mode}.tag`)}
              </span>
              <span className="font-serif text-2xl text-ink">
                {t(`workspace.${mode}.name`)}
              </span>
              <span className="text-sm leading-relaxed text-ink-muted">
                {t(`workspace.${mode}.desc`)}
              </span>
              {minor && mode === 'mentor' && (
                <span className="text-xs text-accent">{t('workspace.adultsOnly')}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="space-y-3 text-center">
        <button
          type="button"
          onClick={confirm}
          disabled={!choice || saving}
          className="rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {saving ? t('workspace.saving') : t('workspace.confirm')}
        </button>
        {error && <p className="text-xs text-accent">{error}</p>}
        <p className="text-[11px] text-ink-muted">{t('workspace.oneTime')}</p>
      </div>

      <Ornament />
    </div>
  );
}
