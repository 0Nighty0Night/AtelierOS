'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Chrome, LogIn, Mail, KeyRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/context';
import { DiscordSignIn } from '@/components/discord-sign-in';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

function mapAuthErrorToKey(rawMessage: string): TranslationKey {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('rate limit') || msg.includes('too many')) {
    return 'auth.rateLimited';
  }
  return 'auth.errorAuth';
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useI18n();
  const next = params.get('next') ?? '/stats';
  const urlError = params.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(
    urlError === 'auth' ? 'auth.errorAuth' : null
  );
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setErrorKey(mapAuthErrorToKey(error.message));
      setLoading(false);
      return;
    }
    router.push(next);
  }

  async function google() {
    setErrorKey(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) setErrorKey(mapAuthErrorToKey(error.message));
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-16">
      <header className="space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">
          Atelier OS
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          {t('auth.loginTitle')}
        </h1>
        <p className="text-sm text-ink-muted">{t('auth.loginSubtitle')}</p>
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
        {t('auth.googleSignIn')}
      </button>

      <DiscordSignIn
        next={next}
        label="auth.discordSignIn"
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
              autoComplete="email"
            />
          </div>
        </label>

        {/*
         * UWAGA: link „Nie pamiętasz hasła?” NIE może być wewnątrz <label>.
         * Kliknięcie w <label> jest przekazywane do powiązanego pola
         * formularza i część przeglądarek (m.in. Safari) anuluje wtedy
         * nawigację linku — wygląda to jak „klikam i nic się nie dzieje”.
         * Dlatego etykieta ma htmlFor, a link jest poza nią.
         */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted"
            >
              {t('auth.password')}
            </label>
            <Link
              href="/forgot-password"
              className="font-mono text-[11px] uppercase tracking-[0.15em] text-primary underline underline-offset-2 hover:opacity-80"
            >
              {t('auth.forgotPassword')}
            </Link>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
            <KeyRound size={14} className="text-ink-muted" />
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="flex-1 bg-transparent text-sm text-ink outline-none"
              autoComplete="current-password"
            />
          </div>
        </div>

        {errorKey && <p className="text-xs text-accent">{t(errorKey)}</p>}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <LogIn size={14} strokeWidth={2} />
          {loading ? t('auth.signingIn') : t('auth.login')}
        </button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        {t('auth.noAccount')}{' '}
        <Link
          href="/register"
          className="text-primary underline underline-offset-2"
        >
          {t('auth.register')}
        </Link>
      </p>

      {/* Linki do dokumentów prawnych — wymagane przez RODO, muszą być
          widoczne dla każdego użytkownika, w tym dla tych bez konta. */}
      <p className="border-t border-line pt-4 text-center text-xs text-ink-muted">
        <Link
          href="/terms"
          className="text-primary underline underline-offset-2"
        >
          {t('legal.termsTitle')}
        </Link>
        <span className="px-2">·</span>
        <Link
          href="/privacy"
          className="text-primary underline underline-offset-2"
        >
          {t('legal.privacyTitle')}
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  const { t } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="text-sm text-ink-muted">{t('common.loading')}</div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}
