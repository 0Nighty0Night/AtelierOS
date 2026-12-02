'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';

type Phase = 'verifying' | 'form' | 'done' | 'invalid';

/**
 * Weryfikacja tokenu jest współdzielona między wywołaniami — React StrictMode
 * uruchamia efekt dwa razy, a token recovery jest jednorazowy. Bez cache
 * drugie wywołanie spaliłoby token i pokazało fałszywy błąd.
 */
let verification: Promise<boolean> | null = null;

function verifyRecoveryToken(tokenHash: string): Promise<boolean> {
  if (!verification) {
    verification = createClient()
      .auth.verifyOtp({ type: 'recovery', token_hash: tokenHash })
      .then(({ error }) => !error);
  }
  return verification;
}

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('verifying');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get('token_hash');
    const type = params.get('type');

    if (!tokenHash || type !== 'recovery') {
      setPhase('invalid');
      return;
    }

    verifyRecoveryToken(tokenHash).then((ok) =>
      setPhase(ok ? 'form' : 'invalid')
    );
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError(t('settings.passwordTooShort'));
      return;
    }
    if (password !== password2) {
      setError(t('settings.passwordMismatch'));
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    if (updateError) {
      setError(t('auth.resetFailed'));
      setLoading(false);
      return;
    }

    // Po resecie kończymy wszystkie sesje — user loguje się nowym hasłem.
    await supabase.auth.signOut({ scope: 'global' }).catch(() => {});
    setPhase('done');
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-12">
      <header className="space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">
          Atelier OS
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          {t('auth.resetTitle')}
        </h1>
        <p className="text-sm text-ink-muted">{t('auth.resetSubtitle')}</p>
      </header>

      {phase === 'verifying' && (
        <p className="text-center text-sm text-ink-muted">
          {t('auth.resetVerifying')}
        </p>
      )}

      {phase === 'invalid' && (
        <div className="space-y-4 text-center">
          <p className="text-sm text-accent">{t('auth.resetInvalid')}</p>
          <Link
            href="/forgot-password"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90"
          >
            {t('auth.forgotSubmit')}
          </Link>
          <p className="text-sm text-ink-muted">
            <Link
              href="/login"
              className="text-primary underline underline-offset-2"
            >
              {t('auth.backToLogin')}
            </Link>
          </p>
        </div>
      )}

      {phase === 'done' && (
        <div className="space-y-4 text-center">
          <p className="text-sm text-primary">{t('auth.resetDone')}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90"
          >
            {t('auth.backToLogin')}
          </Link>
        </div>
      )}

      {phase === 'form' && (
        <form onSubmit={onSubmit} className="space-y-4">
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                className="flex-1 bg-transparent text-sm text-ink outline-none"
                autoComplete="new-password"
              />
            </div>
          </label>

          {error && <p className="text-xs text-accent">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <KeyRound size={14} strokeWidth={2} />
            {loading ? t('auth.resetSaving') : t('auth.resetSubmit')}
          </button>
        </form>
      )}
    </div>
  );
}
