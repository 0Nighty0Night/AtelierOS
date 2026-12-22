'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AccountData } from '@/components/account-data';
import { Ornament } from '@/components/atoms/ornament';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { afterOnboarding, ONBOARDING_ATELIER_PATH } from '@/lib/workspace';

const LINK = 'text-primary underline underline-offset-2';

/**
 * Date of birth and acceptance of the terms, once per account and for every
 * way of signing in. The form does not say which age is required, so nobody
 * is invited to correct the year.
 */
export function AgeForm() {
  const { t } = useI18n();
  const router = useRouter();
  const { account, workspaceMode, refreshModeration, signOut } = useSession();
  const [birthDate, setBirthDate] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = account?.status;
  const reaccept = status === 'reaccept';

  useEffect(() => {
    if (status !== 'ok' || workspaceMode === undefined) return;
    const { search } = window.location;
    router.replace(
      workspaceMode === null
        ? `${ONBOARDING_ATELIER_PATH}${search}`
        : search
          ? afterOnboarding(search)
          : '/stats'
    );
  }, [status, workspaceMode, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/account/declaration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acceptTerms: true, ...(reaccept ? {} : { birthDate }) }),
      });
      // 403 = below the required age or banned: the refreshed state shows the right screen.
      if (!res.ok && res.status !== 403) {
        setError(t(res.status === 400 ? 'age.errorDate' : 'age.error'));
      }
      await refreshModeration();
    } catch {
      setError(t('age.error'));
    }
    setSaving(false);
  }

  if (status === 'ok' || account === undefined) {
    return <p className="py-20 text-center text-sm text-ink-muted">{t('authGate.loading')}</p>;
  }

  if (status === 'refused') {
    return (
      <div className="mx-auto max-w-lg space-y-6 py-6 sm:py-10">
        <header className="space-y-3 text-center">
          <p className="eyebrow justify-center">{t('age.eyebrow')}</p>
          <h1 className="display-serif text-4xl text-ink">{t('age.refusedTitle')}</h1>
          <p className="text-sm leading-relaxed text-ink-muted">{t('age.refusedLead')}</p>
          <p className="text-sm leading-relaxed text-ink-muted">
            {t('age.refusedMistake')}{' '}
            <Link href="/contact" className={LINK}>
              {t('contact.link')}
            </Link>
            .
          </p>
        </header>
        <AccountData />
        <button type="button" onClick={signOut} className={`${LINK} block text-sm`}>
          {t('age.signOut')}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-8 py-6 sm:py-10">
      <header className="space-y-3 text-center">
        <p className="eyebrow justify-center">{t('age.eyebrow')}</p>
        <h1 className="display-serif text-4xl text-ink sm:text-5xl">
          {t(reaccept ? 'age.reacceptTitle' : 'age.title')}
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          {t(reaccept ? 'age.reacceptLead' : 'age.lead')}
        </p>
      </header>

      <form onSubmit={submit} className="card-atelier paper-section space-y-5 border border-line bg-surface/70 p-6">
        {!reaccept && (
          <label className="block space-y-2">
            <span className="text-sm text-ink">{t('age.birthDate')}</span>
            <input
              type="date"
              required
              autoComplete="bday"
              min="1900-01-01"
              max={new Date().toISOString().slice(0, 10)}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-base text-ink"
            />
            <span className="block text-xs leading-relaxed text-ink-muted">{t('age.why')}</span>
          </label>
        )}

        <label className="flex items-start gap-3 text-sm leading-relaxed text-ink">
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-primary"
          />
          <span>
            {t('age.accept')}{' '}
            <Link href="/terms" target="_blank" className={LINK}>
              {t('auth.termsLink')}
            </Link>
            . {t('age.privacy')}{' '}
            <Link href="/privacy" target="_blank" className={LINK}>
              {t('legal.privacyPolicy')}
            </Link>
            .
          </span>
        </label>

        {error && (
          <p role="alert" className="text-xs text-accent">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={saving || !accepted || (!reaccept && !birthDate)}
          className="w-full rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {t(saving ? 'workspace.saving' : 'age.submit')}
        </button>
        <button type="button" onClick={signOut} className="block w-full text-center text-xs text-ink-muted hover:text-ink">
          {t('age.signOut')}
        </button>
      </form>

      <Ornament />
    </div>
  );
}
