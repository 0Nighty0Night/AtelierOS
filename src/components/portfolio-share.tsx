'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

/** Przełącznik „moje portfolio jest publiczne” + link do skopiowania. */
export function PortfolioShare() {
  const { t } = useI18n();
  const [st, setSt] = useState<{ enabled: boolean; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let off = false;
    fetch('/api/profile/portfolio')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !off && d && setSt(d));
    return () => {
      off = true;
    };
  }, []);

  if (!st) return null;
  const url = `${typeof location === 'undefined' ? '' : location.origin}/portfolio/${st.id}`;

  async function toggle() {
    if (!st) return;
    setBusy(true);
    const r = await fetch('/api/profile/portfolio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !st.enabled }),
    });
    if (r.ok) setSt({ ...st, enabled: !st.enabled });
    setBusy(false);
  }

  return (
    <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
      <p className="eyebrow">{t('portfolio.settingsTitle')}</p>
      <p className="text-sm leading-relaxed text-ink-muted">{t('portfolio.settingsBody')}</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
        <input type="checkbox" checked={st.enabled} disabled={busy} onChange={toggle} className="h-5 w-5 accent-[var(--c-primary)]" />
        {t('portfolio.toggle')}
      </label>
      {st.enabled && (
        <div className="flex items-center gap-2">
          <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2/60 px-3 py-2 font-mono text-xs text-ink" />
          <button
            type="button"
            aria-label={t('portfolio.copy')}
            onClick={() => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-line text-ink-muted hover:text-ink"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
      )}
    </section>
  );
}
