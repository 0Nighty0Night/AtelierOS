'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (res.status === 429) {
        setError(t('auth.rateLimited'));
        setLoading(false);
        return;
      }

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(payload.error ?? t('common.error'));
        setLoading(false);
        return;
      }

      setSent(true);
    } catch {
      setError(t('common.error'));
    }

    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-12">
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
              />
            </div>
          </label>

          {error && <p className="text-xs text-accent">{error}</p>}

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
    </div>
  );
}
