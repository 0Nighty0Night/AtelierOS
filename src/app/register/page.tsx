'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Chrome, KeyRound, Mail, UserPlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { DiscordSignIn } from '@/components/discord-sign-in';
import { PENDING_KEY } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

type ResendState = 'idle' | 'sending' | 'sent';

/**
 * Mapowanie stabilnych kodów z `/api/auth/register` oraz
 * `/api/auth/resend-confirmation` na klucze i18n. Nieznany kod kończy się
 * generykiem `auth.registerFailed` — lepiej pokazać ogólny komunikat niż
 * polski tekst z backendu.
 */
function mapRegisterApiCode(code: string | undefined): TranslationKey {
  switch (code) {
    case 'rate_limited':
      return 'auth.rateLimited';
    case 'invalid_input':
      return 'auth.registerInvalidInput';
    case 'invalid_email':
      return 'auth.emailInvalid';
    case 'email_exists':
      return 'auth.emailAlreadyExists';
    case 'send_failed':
      return 'auth.emailSendFailed';
    case 'unavailable':
      return 'auth.serviceUnavailable';
    default:
      return 'auth.registerFailed';
  }
}

/**
 * Fallback dla surowych komunikatów z Supabase Auth (ścieżka Google OAuth
 * zwraca `error.message` bezpośrednio). Ten tekst jest w języku
 * skonfigurowanym w projekcie Supabase — nigdy nie pokazujemy go wprost.
 */
function mapAuthErrorToKey(rawMessage: string): TranslationKey {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('rate limit') || msg.includes('too many')) {
    return 'auth.rateLimited';
  }
  return 'auth.registerFailed';
}

export default function RegisterPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [showKeyHelp, setShowKeyHelp] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendState, setResendState] = useState<ResendState>('idle');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);
    setSent(false);
    setResendState('idle');

    if (!acceptedTerms) {
      setErrorKey('auth.mustAcceptTerms');
      return;
    }
    if (password !== password2) {
      setErrorKey('auth.passwordMismatch');
      return;
    }
    if (password.length < 8) {
      setErrorKey('auth.passwordTooShort');
      return;
    }

    setLoading(true);

    if (geminiKey.trim()) {
      sessionStorage.setItem(PENDING_KEY, geminiKey.trim());
    }

    let res: Response;
    try {
      res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      sessionStorage.removeItem(PENDING_KEY);
      setErrorKey('auth.registerFailed');
      setLoading(false);
      return;
    }

    if (!res.ok) {
      sessionStorage.removeItem(PENDING_KEY);
      if (res.status === 429) {
        setErrorKey('auth.rateLimited');
        setLoading(false);
        return;
      }
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      setErrorKey(mapRegisterApiCode(payload.error));
      setLoading(false);
      return;
    }

    setSent(true);
    setLoading(false);
  }

  async function resend() {
    setErrorKey(null);
    setResendState('sending');

    try {
      const res = await fetch('/api/auth/resend-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (res.status === 429) {
        setErrorKey('auth.rateLimited');
        setResendState('idle');
        return;
      }

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setErrorKey(mapRegisterApiCode(payload.error));
        setResendState('idle');
        return;
      }

      setResendState('sent');
    } catch {
      setErrorKey('auth.registerFailed');
      setResendState('idle');
    }
  }

  async function google() {
    setErrorKey(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/stats`,
      },
    });
    if (error) setErrorKey(mapAuthErrorToKey(error.message));
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-12">
      <header className="space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">
          Atelier OS
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          {t('auth.registerTitle')}
        </h1>
        <p className="text-sm text-ink-muted">{t('auth.registerSubtitle')}</p>
      </header>
      <p className="text-center text-sm">
        <Link
          href="/sketch"
          className="inline-flex min-h-11 items-center text-ink underline decoration-accent underline-offset-4"
        >
          {t('landing.tryAsGuest')}
        </Link>
      </p>


      <button
        onClick={google}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 py-3 text-sm text-ink transition hover:bg-surface-2"
      >
        <Chrome size={16} strokeWidth={1.75} />
        {t('auth.googleSignUp')}
      </button>

      <DiscordSignIn
        next="/stats"
        label="auth.discordSignUp"
        onError={(m) => setErrorKey(mapAuthErrorToKey(m))}
      />

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-muted">
          {t('common.or')}
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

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
            />
          </div>
        </label>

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

        <label className="block space-y-2">
          <span className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              {t('auth.geminiKeyLabel')}
            </span>
            <button
              type="button"
              onClick={() => setShowKeyHelp((v) => !v)}
              className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary hover:underline"
            >
              {showKeyHelp
                ? t('auth.keyHelpToggleHide')
                : t('auth.keyHelpToggleShow')}
            </button>
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
            <KeyRound size={14} className="text-ink-muted" />
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              className="flex-1 bg-transparent text-sm text-ink outline-none"
              placeholder={t('auth.geminiKeyPlaceholder')}
            />
          </div>
          {/* Krótki, stały komunikat pod polem — użytkownik ma wiedzieć
              od razu, że klucz jest szyfrowany, do czego służy i że może
              go w każdej chwili usunąć w Ustawieniach. Bez tego zdania
              pole „Gemini API key” prosi o wrażliwy sekret bez kontekstu. */}
          <p className="text-[11px] leading-relaxed text-ink-muted">
            {t('auth.geminiKeyNotice')}
          </p>
        </label>

        {showKeyHelp && (
          <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-xs leading-relaxed text-ink-muted">
            <p className="mb-2 font-semibold text-ink">
              {t('auth.geminiKeyHelpTitle')}
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                {t('auth.geminiKeyHelpStep1Prefix')}{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  aistudio.google.com/app/apikey
                </a>
              </li>
              <li>{t('auth.geminiKeyHelpStep2')}</li>
              <li>{t('auth.geminiKeyHelpStep3')}</li>
              <li>{t('auth.geminiKeyHelpStep4')}</li>
              <li>{t('auth.geminiKeyHelpStep5')}</li>
            </ol>
            <p className="mt-2">{t('auth.geminiKeyHelpNote')}</p>
          </div>
        )}

        {/* Wymagana zgoda na regulamin i politykę prywatności — RODO.
            Linki otwieramy w nowej karcie, żeby użytkownik nie tracił
            wypełnionego formularza. */}
        <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--c-primary)]"
          />
          <span>
            {t('auth.acceptTermsBefore')}{' '}
            <Link
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline underline-offset-2"
            >
              {t('auth.termsLink')}
            </Link>{' '}
            {t('auth.and')}{' '}
            <Link
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline underline-offset-2"
            >
              {t('auth.privacyLink')}
            </Link>
          </span>
        </label>

        {errorKey && <p className="text-xs text-accent">{t(errorKey)}</p>}

        {sent && (
          <div className="space-y-2">
            <p className="text-xs text-primary">
              {t('auth.emailConfirmSent')}
            </p>
            {resendState === 'sent' ? (
              <p className="text-xs text-ink-muted">{t('auth.resendSent')}</p>
            ) : (
              <button
                type="button"
                onClick={resend}
                disabled={resendState === 'sending'}
                className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary hover:underline disabled:opacity-40"
              >
                {resendState === 'sending'
                  ? t('auth.resending')
                  : t('auth.resend')}
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <UserPlus size={14} strokeWidth={2} />
          {loading ? t('auth.creatingAccount') : t('auth.register')}
        </button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        {t('auth.haveAccount')}{' '}
        <Link
          href="/login"
          className="text-primary underline underline-offset-2"
        >
          {t('auth.login')}
        </Link>
      </p>
    </div>
  );
}
