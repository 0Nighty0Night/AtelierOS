'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { answerLegalRequest, loadLegalRequests } from '@/lib/admin-client';
import { useI18n } from '@/lib/i18n/context';
import type { LegalRequest } from '@/lib/legal';

const card = 'space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8';
const btn =
  'rounded-full border border-line px-4 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40';

type Notify = (kind: 'ok' | 'error', text: string) => void;

/** Inbox of the contact form: reports, appeals, complaints, data requests. */
export function LegalPanel({ notify }: { notify: Notify }) {
  const { t } = useI18n();
  const [items, setItems] = useState<LegalRequest[] | null | undefined>(undefined);
  const load = useCallback(() => loadLegalRequests().then(setItems), []);
  useEffect(() => {
    void loadLegalRequests().then(setItems);
  }, []);

  if (items === undefined) return <Loader2 size={16} className="animate-spin text-ink-muted" />;
  if (items === null) return <p className="text-sm text-accent">{t('admin.actionError')}</p>;

  return (
    <section className={card}>
      <h2 className="font-serif text-2xl text-ink">{t('adminLegal.title')}</h2>
      <p className="text-xs leading-relaxed text-ink-muted">{t('adminLegal.hint')}</p>
      {items.length === 0 && <p className="text-sm text-ink-muted">{t('adminLegal.empty')}</p>}
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <Item key={item.id} item={item} notify={notify} onDone={load} />
        ))}
      </ul>
    </section>
  );
}

function Item({ item, notify, onDone }: { item: LegalRequest; notify: Notify; onDone: () => Promise<void> }) {
  const { t, language } = useI18n();
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const open = item.status === 'open';

  async function close(status: 'resolved' | 'dismissed') {
    setBusy(true);
    const res = await answerLegalRequest(item.id, status, answer.trim());
    setBusy(false);
    notify(res.ok ? 'ok' : 'error', res.ok ? t('adminLegal.sent') : (res.error ?? t('admin.actionError')));
    if (res.ok) await onDone();
  }

  return (
    <li className={`space-y-2 py-4 text-sm text-ink ${open ? '' : 'opacity-60'}`}>
      <p className="font-medium">
        {t(`contact.kind.${item.kind}`)}
        {item.category && ` · ${t(`contact.category.${item.category}`)}`}
      </p>
      <p className="text-xs text-ink-muted">
        {item.id.slice(0, 8)} · {new Date(item.created_at).toLocaleString(language)} · {item.contact_name ?? '-'} ·{' '}
        {item.contact_email ?? t('adminLegal.anonymous')} · {item.language}
      </p>
      {/* Plain text on purpose: a stranger typed this address. */}
      {item.target_url && <p className="break-all font-mono text-xs text-ink-muted">{item.target_url}</p>}
      <p className="whitespace-pre-wrap break-words">{item.message}</p>
      {open ? (
        <>
          <textarea
            rows={3}
            maxLength={4000}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            aria-label={t('adminLegal.answer')}
            placeholder={t('adminLegal.answer')}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} disabled={busy || answer.trim().length < 3} onClick={() => close('resolved')}>
              {t('adminLegal.resolve')}
            </button>
            <button type="button" className={btn} disabled={busy || answer.trim().length < 3} onClick={() => close('dismissed')}>
              {t('adminLegal.dismiss')}
            </button>
          </div>
        </>
      ) : (
        <p className="whitespace-pre-wrap break-words border-l-2 border-line pl-3 text-xs text-ink-muted">{item.response}</p>
      )}
    </li>
  );
}
