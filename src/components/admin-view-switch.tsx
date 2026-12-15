'use client';

import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { WorkspaceMode } from '@/lib/workspace';

/** Admin: przełącznik podglądu Mentor / Community (tylko widok klienta). */
export function AdminViewSwitch() {
  const { isAdmin, workspaceMode, setViewAs } = useSession();
  const { t } = useI18n();
  if (!isAdmin || !workspaceMode) return null;
  const opts: [WorkspaceMode, string][] = [
    ['mentor', t('admin.viewMentor')],
    ['community', t('admin.viewCommunity')],
  ];
  return (
    <div role="group" aria-label={t('admin.viewHint')} className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
      <span>{t('admin.viewAs')}</span>
      {opts.map(([m, label]) => (
        <button
          key={m}
          type="button"
          aria-pressed={workspaceMode === m}
          onClick={() => setViewAs(m)}
          className={`rounded-full border px-2.5 py-1 transition ${workspaceMode === m ? 'border-primary bg-primary/15 text-ink' : 'border-line hover:text-ink'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
