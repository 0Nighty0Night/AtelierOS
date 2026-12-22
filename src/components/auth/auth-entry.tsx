'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Chrome, KeyRound, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';
import { DiscordSignIn } from '@/components/discord-sign-in';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { safeNext } from '@/lib/request-origin';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const API_ERRORS: Record<string, TranslationKey> = {
  rate_limited: 'auth.rateLimited',
  invalid_email: 'auth.emailInvalid',
  send_failed: 'auth.emailSendFailed',
  unavailable: 'auth.serviceUnavailable',
};

/** Supabase messages come in the project's language, so they are never shown as they are. */
function authErrorKey(message: string, fallback: TranslationKey): TranslationKey {
  return /rate limit|too many/i.test(message) ? 'auth.rateLimited' : fallback;
}

const FIELD = 'flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 focus-within:border-primary';
// `data-bare` on the input: the frame around it is the field, so ui-styles.css must not draw a second one.
const INPUT = 'min-h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none sm:text-sm';
const LABEL = 'font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted';
const SUBMIT =
  'flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40';
const TEXT_BUTTON = 'inline-flex min-h-11 items-center text-primary underline underline-offset-2 disabled:opacity-40';

/**
 * One screen for signing in and signing up: Google, Discord, or a code sent by
 * e-mail. A code creates the account when there is none, so `/login` and
 * `/register` differ only in the heading and the password option.
 */
export function AuthEntry({ mode }: { mode: 'login' | 'register' }) {
  const { t, language } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));

  const [step, setStep] = useState<'email' | 'password' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [digits, setDigits] = useState(6);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(
    params.get('error') === 'auth' ? 'auth.errorAuth' : null
  );
  const [inApp, setInApp] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => setInApp(isInAppBrowser(navigator.userAgent)), []);
  useEffect(() => {
    if (step === 'code') codeInput.current?.focus();
  }, [step]);

  function goTo(target: typeof step) {
    setErrorKey(null);
    setResent(false);
    setCode('');
    setStep(target);
  }

  async function sendCode(again = false) {
    setErrorKey(null);
    setResent(false);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, language }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; digits?: number };
      if (!res.ok) {
        setErrorKey(API_ERRORS[body.error ?? ''] ?? 'auth.serviceUnavailable');
        return;
      }
      if (body.digits) setDigits(body.digits);
      setCode('');
      setStep('code');
      setResent(again);
    } catch {
      setErrorKey('auth.serviceUnavailable');
    } finally {
      setBusy(false);
    }
  }

  async function verify(token: string) {
    setErrorKey(null);
    setBusy(true);
    const { error } = await createClient().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token,
      type: 'email',
    });
    if (error) {
      setErrorKey(authErrorKey(error.message, 'auth.codeInvalid'));
      setCode('');
      setBusy(false);
      codeInput.current?.focus();
      return;
    }
    router.replace(next);
  }

  async function signInWithPassword() {
    setErrorKey(null);
    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) {
      setErrorKey(authErrorKey(error.message, 'auth.errorAuth'));
      setBusy(false);
      return;
    }
    router.replace(next);
  }

  async function google() {
    setErrorKey(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) setErrorKey(authErrorKey(error.message, 'auth.errorAuth'));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (step === 'code') void verify(code);
    else if (step === 'password') void signInWithPassword();
    else void sendCode();
  }

  const loginHref = params.get('next') ? `/login?next=${encodeURIComponent(next)}` : '/login';
  const error = (
    <p role="alert" className="text-sm text-accent empty:hidden">
      {errorKey && t(errorKey)}
    </p>
  );

  return (
    <div className="mx-auto max-w-md space-y-6 pb-8 sm:py-12">
      <header className="space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">Atelier OS</p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          {t(step === 'code' ? 'auth.codeTitle' : mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}
        </h1>
        <p className="text-sm text-ink-muted">
          {step === 'code' ? (
            <>
              {t('auth.codeSentTo')} <strong className="break-all font-medium text-ink">{email}</strong>
            </>
          ) : (
            t(mode === 'login' ? 'auth.loginSubtitle' : 'auth.registerSubtitle')
          )}
        </p>
      </header>

      {step === 'code' ? (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-2">
            <span className={LABEL}>{t('auth.codeLabel')}</span>
            <input
              ref={codeInput}
              value={code}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '').slice(0, digits);
                setCode(value);
                if (value.length === digits && !busy) void verify(value);
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              className="min-h-14 w-full rounded-xl border border-line bg-surface-2/50 text-center font-mono text-2xl tracking-[0.4em] text-ink outline-none focus:border-primary"
            />
          </label>
          {error}
          <button type="submit" disabled={busy || code.length !== digits} className={SUBMIT}>
            {t(busy ? 'auth.signingIn' : 'auth.codeSubmit')}
          </button>
          <p role="status" className="text-center text-sm text-ink-muted">
            {t(resent ? 'auth.codeResent' : 'auth.codeHint')}
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 text-sm">
            <button type="button" disabled={busy} onClick={() => void sendCode(true)} className={TEXT_BUTTON}>
              {t('auth.codeResend')}
            </button>
            <button type="button" disabled={busy} onClick={() => goTo('email')} className={TEXT_BUTTON}>
              {t('auth.codeChangeEmail')}
            </button>
          </div>
        </form>
      ) : (
        <>
          {inApp ? (
            <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted">{t('auth.inAppNote')}</p>
          ) : (
            <button
              type="button"
              onClick={google}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-sm text-ink transition hover:bg-surface-2"
            >
              <Chrome size={16} strokeWidth={1.75} />
              {t(mode === 'login' ? 'auth.googleSignIn' : 'auth.googleSignUp')}
            </button>
          )}
          <DiscordSignIn
            next={next}
            label={mode === 'login' ? 'auth.discordSignIn' : 'auth.discordSignUp'}
            onError={(m) => setErrorKey(authErrorKey(m, 'auth.errorAuth'))}
          />

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-muted">{t('common.or')}</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block space-y-2">
              <span className={LABEL}>{t('auth.email')}</span>
              <span className={FIELD}>
                <Mail size={14} className="text-ink-muted" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-bare
                  className={INPUT}
                  placeholder={t('auth.emailPlaceholder')}
                  autoComplete="email"
                />
              </span>
            </label>

            {step === 'password' && (
              <label className="block space-y-2">
                <span className={LABEL}>{t('auth.password')}</span>
                <span className={FIELD}>
                  <KeyRound size={14} className="text-ink-muted" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    data-bare
                  className={INPUT}
                    autoComplete="current-password"
                  />
                </span>
              </label>
            )}

            {error}

            <button type="submit" disabled={busy} className={SUBMIT}>
              {step === 'password'
                ? t(busy ? 'auth.signingIn' : 'auth.login')
                : t(busy ? 'auth.codeSending' : 'auth.codeSend')}
              <ArrowRight size={14} aria-hidden />
            </button>
          </form>

          <div className="flex flex-col items-center text-sm text-ink-muted">
            {mode === 'login' ? (
              <div className="flex flex-wrap justify-center gap-x-6">
                <button type="button" onClick={() => goTo(step === 'password' ? 'email' : 'password')} className={TEXT_BUTTON}>
                  {t(step === 'password' ? 'auth.useCode' : 'auth.usePassword')}
                </button>
                {step === 'password' && (
                  <Link href="/forgot-password" className={TEXT_BUTTON}>
                    {t('auth.forgotPassword')}
                  </Link>
                )}
              </div>
            ) : (
              <p>
                {t('auth.haveAccount')}{' '}
                <Link href={loginHref} className={TEXT_BUTTON}>
                  {t('auth.login')}
                </Link>
              </p>
            )}
            {/* Someone who came from the daily exercise has already tried it. */}
            {!next.startsWith('/today') && (
              <Link href="/today" className={TEXT_BUTTON}>
                {t('landing.tryAsGuest')}
              </Link>
            )}
          </div>

          {/* Shown on both screens and above every sign-up method, because each of them can create an account. */}
          <p className="border-t border-line pt-4 text-center text-xs leading-relaxed text-ink-muted">
            {t('auth.consentBefore')}{' '}
            <Link href="/terms" target="_blank" className="text-primary underline underline-offset-2">
              {t('auth.termsLink')}
            </Link>{' '}
            {t('auth.and')}{' '}
            <Link href="/privacy" target="_blank" className="text-primary underline underline-offset-2">
              {t('auth.privacyLink')}
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}
