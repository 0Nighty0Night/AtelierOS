'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KeyRound, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

type Phase = 'verifying' | 'form' | 'done' | 'invalid';

/**
 * Mapowanie stabilnych kodów z `/api/auth/forgot-password` na klucze i18n.
 * Nieznany kod kończy się generykiem `common.error` — lepiej pokazać ogólny
 * komunikat niż polski tekst z backendu na angielskim UI.
 */
function mapForgotApiCode(code: string | undefined): TranslationKey {
  switch (code) {
    case 'rate_limited':
      return 'auth.rateLimited';
    case 'invalid_email':
      return 'auth.forgotInvalidEmail';
    case 'unavailable':
      return 'auth.forgotUnavailable';
    case 'send_failed':
      return 'auth.forgotSendFailed';
    default:
      return 'common.error';
  }
}

/**
 * Cache weryfikacji po token_hash.
 *
 * `verifyOtp` jest jednorazowy — drugie wywołanie z tym samym tokenem zwróci
 * błąd. React StrictMode w dev podwaja effecty, więc cache'ujemy wynik, żeby
 * nie spalić tokenu przy podwójnym montowaniu. Klucz (tokenHash) jest istotny:
 * bez niego drugi reset w tej samej sesji dostałby wynik pierwszego.
 *
 * `.catch(() => false)` jest krytyczne — bez niego odrzucona obietnica
 * (np. przy chwilowym błędzie sieci albo wyjątku z `createClient()`)
 * zostawiała użytkownika na wiecznym „Sprawdzam link…".
 */
const verifications = new Map<string, Promise<boolean>>();
function verifyRecoveryToken(tokenHash: string): Promise<boolean> {
  const cached = verifications.get(tokenHash);
  if (cached) return cached;

  const promise = createClient()
    .auth.verifyOtp({ type: 'recovery', token_hash: tokenHash })
    .then(({ error }) => !error)
    .catch(() => false);
  verifications.set(tokenHash, promise);
  return promise;
}

// =========================================================================
// Tryb 1: prośba o link (bez token_hash w URL)
// =========================================================================
function RequestLinkForm() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (res.status === 429) {
        setErrorKey('auth.rateLimited');
        setLoading(false);
        return;
      }

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorKey(mapForgotApiCode(payload.error));
        setLoading(false);
        return;
      }

      setSent(true);
    } catch {
      setErrorKey('common.error');
    }

    setLoading(false);
  }

  return (
    <>
      <header className="space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">
          Atelier OS
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          {t('auth.forgotTitle')}
        </h1>
        <p className="text-sm text-ink-muted">{t('auth.forgotSubtitle')}</p>
      </header>

      {sent ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-primary">{t('auth.forgotSent')}</p>
          <p className="text-sm text-ink-muted">
            <Link
              href="/login"
              className="text-primary underline underline-offset-2"
            >
              {t('auth.backToLogin')}
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              {t('auth.email')}
            </span>
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
              <Mail size={14} className="text-ink-muted" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 bg-transparent text-sm text-ink outline-none"
                placeholder="ty@example.com"
                autoComplete="email"
              />
            </div>
          </label>

          {errorKey && <p className="text-xs text-accent">{t(errorKey)}</p>}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <Mail size={14} strokeWidth={2} />
            {loading ? t('auth.forgotSending') : t('auth.forgotSubmit')}
          </button>

          <p className="text-center text-sm text-ink-muted">
            <Link
              href="/login"
              className="text-primary underline underline-offset-2"
            >
              {t('auth.backToLogin')}
            </Link>
          </p>
        </form>
      )}
    </>
  );
}

// =========================================================================
// Tryb 2: ustawienie nowego hasła (z token_hash w URL)
// =========================================================================
function SetPasswordForm({ token }: { token: string }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('verifying');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    verifyRecoveryToken(token)
      .then((ok) => {
        if (cancelled) return;
        setPhase(ok ? 'form' : 'invalid');
      })
      .catch(() => {
        if (cancelled) return;
        setPhase('invalid');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    if (password.length < 8) {
      setErrorKey('auth.passwordTooShort');
      return;
    }
    if (password !== password2) {
      setErrorKey('auth.passwordMismatch');
      return;
    }

    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setErrorKey('auth.resetFailed');
      return;
    }
    setPhase('done');
  }

  return (
    <>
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
          <p className="text-sm text-ink-muted">
            <Link
              href="/forgot-password"
              className="text-primary underline underline-offset-2"
            >
              {t('auth.forgotSubmit')}
            </Link>
          </p>
        </div>
      )}

      {phase === 'done' && (
        <div className="space-y-4 text-center">
          <p className="text-sm text-primary">{t('auth.resetDone')}</p>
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

      {phase === 'form' && (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              {t('auth.password')}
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
              {t('auth.passwordRepeat')}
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

          {errorKey && <p className="text-xs text-accent">{t(errorKey)}</p>}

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
    </>
  );
}

function ForgotPasswordInner() {
  const params = useSearchParams();
  const token = params.get('token_hash');

  return (
    <div className="mx-auto max-w-md space-y-6 py-12">
      {token ? <SetPasswordForm token={token} /> : <RequestLinkForm />}
    </div>
  );
}

export default function ForgotPasswordPage() {
  const { t } = useI18n();

  // `useSearchParams()` w komponencie klienckim MUSI być pod <Suspense>.
  // Bez tego Next wiesza render przy prerenderze — strona wychodzi pusta
  // (poprawny URL, zero treści).
  return (
    <Suspense
      fallback={
        <div className="text-sm text-ink-muted">{t('common.loading')}</div>
      }
    >
      <ForgotPasswordInner />
    </Suspense>
  );
}
