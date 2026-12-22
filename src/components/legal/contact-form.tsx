'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Ornament } from '@/components/atoms/ornament';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { OPERATOR, REQUEST_CATEGORIES, REQUEST_KINDS, type RequestCategory, type RequestKind } from '@/lib/legal';

const FIELD = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-base text-ink sm:text-sm';
const LINK = 'text-primary underline underline-offset-2';

interface Props {
  initialKind: RequestKind;
  initialUrl: string;
  /** Number of the decision being appealed. */
  reference: string;
}

/** One contact point for reports, appeals, complaints and data requests. Works without an account. */
export function ContactForm({ initialKind, initialUrl, reference }: Props) {
  const { t } = useI18n();
  const { user } = useSession();
  const [kind, setKind] = useState<RequestKind>(initialKind);
  const [category, setCategory] = useState<RequestCategory | ''>('');
  const [targetUrl, setTargetUrl] = useState(initialUrl);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [goodFaith, setGoodFaith] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const isContent = kind === 'content';
  const contactOptional = isContent && category === 'child_safety';
  // The account address is prefilled, except in a report that may stay anonymous.
  const emailValue = email ?? (contactOptional ? '' : (user?.email ?? ''));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          message: kind === 'appeal' && reference ? `[${reference}] ${message}` : message,
          ...(isContent && category ? { category } : {}),
          ...(isContent ? { goodFaith } : {}),
          ...(targetUrl.trim() ? { targetUrl: targetUrl.trim() } : {}),
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(emailValue.trim() ? { email: emailValue.trim() } : {}),
        }),
      });
      if (res.status === 429) setError(t('contact.errorRate'));
      else if (res.status === 400) setError(t('contact.errorInput'));
      else if (!res.ok) setError(t('contact.error'));
      else setSent(((await res.json()) as { reference: string }).reference);
    } catch {
      setError(t('contact.error'));
    }
    setBusy(false);
  }

  if (sent) {
    return (
      <div role="status" className="mx-auto max-w-lg space-y-4 py-10 text-center">
        <h1 className="display-serif text-4xl text-ink">{t('contact.sentTitle')}</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          {t('contact.sentLead')} <span className="font-mono text-ink">{sent}</span>
        </p>
        <Link href="/" className={LINK}>
          {t('contact.back')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-8 py-6 sm:py-10">
      <header className="space-y-3">
        <p className="eyebrow">{t('contact.eyebrow')}</p>
        <h1 className="display-serif text-4xl text-ink sm:text-5xl">{t('contact.title')}</h1>
        <p className="text-sm leading-relaxed text-ink-muted">{t('contact.lead')}</p>
        {OPERATOR.email && (
          <p className="text-sm text-ink-muted">
            {t('contact.orMail')}{' '}
            <a href={`mailto:${OPERATOR.email}`} className={LINK}>
              {OPERATOR.email}
            </a>
          </p>
        )}
      </header>

      <form onSubmit={submit} className="card-atelier paper-section space-y-5 border border-line bg-surface/70 p-6">
        <label className="block space-y-2">
          <span className="text-sm text-ink">{t('contact.kind')}</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as RequestKind)} className={FIELD}>
            {REQUEST_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`contact.kind.${k}`)}
              </option>
            ))}
          </select>
        </label>

        {isContent && (
          <>
            <label className="block space-y-2">
              <span className="text-sm text-ink">{t('contact.category')}</span>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value as RequestCategory)}
                className={FIELD}
              >
                <option value="" disabled>
                  {t('contact.choose')}
                </option>
                {REQUEST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(`contact.category.${c}`)}
                  </option>
                ))}
              </select>
            </label>
            {contactOptional && (
              <p className="text-xs leading-relaxed text-accent">
                {t('contact.childSafety')}{' '}
                <a href="https://dyzurnet.pl" target="_blank" rel="noopener noreferrer" className={LINK}>
                  dyzurnet.pl
                </a>
                .
              </p>
            )}
            <label className="block space-y-2">
              <span className="text-sm text-ink">{t('contact.url')}</span>
              <input
                required
                maxLength={1000}
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className={FIELD}
              />
              <span className="block text-xs text-ink-muted">{t('contact.urlHint')}</span>
            </label>
          </>
        )}

        <label className="block space-y-2">
          <span className="text-sm text-ink">{t(isContent ? 'contact.why' : 'contact.message')}</span>
          <textarea
            required
            minLength={10}
            maxLength={3900}
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={FIELD}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2">
            <span className="text-sm text-ink">
              {t('contact.name')}
              {(!isContent || contactOptional) && ` (${t('contact.optional')})`}
            </span>
            <input
              required={isContent && !contactOptional}
              maxLength={120}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
            />
          </label>
          <label className="block space-y-2">
            <span className="text-sm text-ink">
              {t('contact.email')}
              {contactOptional && ` (${t('contact.optional')})`}
            </span>
            <input
              type="email"
              required={!contactOptional}
              maxLength={254}
              autoComplete="email"
              value={emailValue}
              onChange={(e) => setEmail(e.target.value)}
              className={FIELD}
            />
          </label>
        </div>

        {isContent && (
          <label className="flex items-start gap-3 text-sm leading-relaxed text-ink">
            <input
              type="checkbox"
              required
              checked={goodFaith}
              onChange={(e) => setGoodFaith(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-primary"
            />
            {t('contact.goodFaith')}
          </label>
        )}

        {error && (
          <p role="alert" className="text-xs text-accent">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {t(busy ? 'contact.sending' : 'contact.send')}
        </button>
        <p className="text-xs leading-relaxed text-ink-muted">
          {t('contact.data')}{' '}
          <Link href="/privacy" className={LINK}>
            {t('legal.privacyPolicy')}
          </Link>
          .
        </p>
      </form>

      <Ornament />
    </div>
  );
}
