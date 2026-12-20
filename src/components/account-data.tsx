'use client';

import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';

/** Eksport własnych danych (JSON) i trwałe usunięcie konta z potwierdzeniem e-mailem. */
export function AccountData() {
  const { t } = useI18n();
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const match =
    !!user?.email && email.trim().toLowerCase() === user.email.toLowerCase();

  async function remove() {
    if (!match || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/settings/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmEmail: email.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        code?: string;
      };
      if (res.ok && data.deleted) {
        await signOut().catch(() => {});
        window.location.href = '/';
        return;
      }
      if (data.code === 'admin_account') setError(t('wsw.delAdmin'));
      else if (data.code === 'email_mismatch') setError(t('wsw.delMismatch'));
      else if (res.status === 429) setError(t('wsw.delRate'));
      else setError(t('wsw.delError'));
    } catch {
      setError(t('wsw.delError'));
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4 border-t border-line pt-4">
      <div className="space-y-1">
        <p className="text-sm text-ink">{t('wsw.exportTitle')}</p>
        <p className="text-xs text-ink-muted">{t('wsw.exportHint')}</p>
        <a
          href="/api/settings/export"
          download
          className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm text-ink-muted transition hover:text-ink"
        >
          <Download size={14} strokeWidth={1.75} />
          {t('wsw.exportBtn')}
        </a>
      </div>

      <div className="space-y-2">
        <p className="text-sm text-ink">{t('wsw.delTitle')}</p>
        <p className="text-xs text-ink-muted">{t('wsw.delHint')}</p>
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 px-4 py-2 text-sm text-accent transition hover:bg-accent/10"
          >
            <Trash2 size={14} strokeWidth={1.75} />
            {t('wsw.delBtn')}
          </button>
        ) : (
          <div className="space-y-2 rounded-2xl border border-accent/40 bg-accent/[0.04] p-3">
            <label htmlFor="del-email" className="block text-xs text-ink-muted">
              {t('wsw.delConfirmLabel')}
            </label>
            <input
              id="del-email"
              type="email"
              value={email}
              autoComplete="off"
              onChange={(e) => setEmail(e.target.value)}
              className="w-full max-w-sm rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-sm text-ink outline-none focus:border-accent/60"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={remove}
                disabled={!match || busy}
                className="rounded-full bg-accent px-4 py-2 text-sm text-canvas transition disabled:opacity-40"
              >
                {busy ? t('wsw.working') : t('wsw.delConfirm')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setEmail('');
                  setError('');
                }}
                className="rounded-full border border-line px-4 py-2 text-sm text-ink-muted transition hover:text-ink"
              >
                {t('wsw.cancel')}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-xs text-accent">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
