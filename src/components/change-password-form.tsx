'use client';

import { useState } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';

/**
 * Zmiana hasła dla zalogowanego użytkownika.
 *
 * Re-autentykacja: przed `updateUser` wymagamy obecnego hasła
 * (`signInWithPassword`). Sama sesja nie wystarcza — dzięki temu przejęte
 * ciasteczko nie pozwala zmienić hasła bez znajomości starego.
 *
 * Po zmianie unieważniamy wszystkie inne sesje (`signOut({ scope: 'others' })`),
 * więc stary token na innym urządzeniu przestaje działać.
 */
export function ChangePasswordForm() {
  const { t } = useI18n();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [next2, setNext2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (next.length < 8) {
      setError(t('settings.passwordTooShort'));
      return;
    }
    if (next !== next2) {
      setError(t('settings.passwordMismatch'));
      return;
    }
    if (next === current) {
      setError(t('settings.passwordSame'));
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;

    if (!user?.email) {
      setError(t('settings.passwordError'));
      setLoading(false);
      return;
    }

    const providers = (user.app_metadata?.providers ?? []) as string[];
    if (providers.length > 0 && !providers.includes('email')) {
      setError(t('settings.passwordNoEmail'));
      setLoading(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: current,
    });
    if (signInError) {
      setError(t('settings.passwordWrong'));
      setLoading(false);
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: next,
    });
    if (updateError) {
      setError(t('settings.passwordError'));
      setLoading(false);
      return;
    }

    await supabase.auth.signOut({ scope: 'others' }).catch(() => {});

    setCurrent('');
    setNext('');
    setNext2('');
    setSuccess(t('settings.passwordChanged'));
    setLoading(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          {t('settings.password')}
        </p>
        <p className="text-xs text-ink-muted">{t('settings.passwordDesc')}</p>
      </div>

      <label className="block space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          {t('settings.currentPassword')}
        </span>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
          <KeyRound size={14} className="text-ink-muted" />
          <input
            type="password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="flex-1 bg-transparent text-sm text-ink outline-none"
            autoComplete="current-password"
          />
        </div>
      </label>

      {/* Accounts created with an e-mail code have no password yet; the reset mail sets the first one. */}
      <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-2">
        {t('settings.noPassword')}
      </Link>

      <label className="block space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          {t('settings.newPassword')}
        </span>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
          <KeyRound size={14} className="text-ink-muted" />
          <input
            type="password"
            required
            minLength={8}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="flex-1 bg-transparent text-sm text-ink outline-none"
            placeholder={t('auth.passwordMin')}
            autoComplete="new-password"
          />
        </div>
      </label>

      <label className="block space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          {t('settings.newPasswordRepeat')}
        </span>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
          <KeyRound size={14} className="text-ink-muted" />
          <input
            type="password"
            required
            minLength={8}
            value={next2}
            onChange={(e) => setNext2(e.target.value)}
            className="flex-1 bg-transparent text-sm text-ink outline-none"
            autoComplete="new-password"
          />
        </div>
      </label>

      {error && <p className="text-xs text-accent">{error}</p>}
      {success && <p className="text-xs text-primary">{success}</p>}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40 sm:w-auto"
      >
        <KeyRound size={14} strokeWidth={2} />
        {loading ? t('settings.changingPassword') : t('settings.changePassword')}
      </button>
    </form>
  );
}
