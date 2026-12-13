'use client';

import { useStatus } from '@/components/status-provider';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { STATUS_COLORS } from '@/lib/status';
import type { MentorStatus } from '@/lib/status';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const STATUS_LABEL_KEY: Record<MentorStatus, TranslationKey> = {
  online: 'status.online',
  standby: 'status.standby',
  offline: 'status.offline',
};

export function StatusBadge() {
  const { status, hydrated } = useStatus();
  const { workspaceMode } = useSession();
  const { t } = useI18n();
  // Community nie ma mentora — badge mówi o wspólnocie (plan §12.1).
  const community = workspaceMode === 'community';
  const color = community ? 'var(--c-primary)' : STATUS_COLORS[status];
  const label = community ? t('status.community') : t(STATUS_LABEL_KEY[status]);

  return (
    /*
     * Wariant responsywny w jednym komponencie:
     *   • < sm  — bez prefiksu „STATUS:", ciaśniejsze `tracking` etykiety.
     *   • ≥ sm  — dotychczasowa, pełna forma.
     * Dzięki temu `nav.tsx` nie musi już ukrywać badge'a na telefonie.
     *
     * Wizualnie: zamiast pigułki (`rounded-full border bg-surface/60`)
     * mamy tu „wpis w dzienniku" — pigmentową kropkę po lewej, mono-labelę
     * z rozstrzelonym trackingiem i cienką kreskę pod spodem w kolorze
     * statusu. Kreska używa gradientu wygasającego ku prawemu końcowi,
     * więc czyta się jak odręczne podkreślenie, nie jak border z Figmy.
     *
     * `pb-1` robi miejsce na absolutnie pozycjonowaną kreskę (1 px,
     * `bottom-0`), żeby nie nachodziła na tekst. `shrink-0` zostaje —
     * badge nie może się ściskać w headerze na 360 px.
     */
    <div className="relative flex shrink-0 items-center gap-1.5 pb-1 sm:gap-2">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          background: color,
          // Świecenie (box-shadow z kolorem) celowo USUNIĘTE — na małej
          // kropce dawało efekt „LED dashboardu", który jest jedną z
          // najczęstszych sygnatur interfejsów generowanych automatycznie.
          // Pulsowanie zostaje: subtelnie sygnalizuje aktywność w trybie
          // online, a w standby/offline kropka jest statyczna i matowa.
          animation: !community && status === 'online' ? 'statusPulse 2s infinite' : 'none',
        }}
      />
      <span className="hidden font-mono text-[9px] uppercase tracking-[0.24em] text-ink-muted sm:inline">
        {t('status.prefix')}
      </span>
      <span
        className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.14em] sm:text-[10px] sm:tracking-[0.22em]"
        style={{ color }}
      >
        {community || hydrated ? label : '…'}
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
        style={{
          background: `linear-gradient(90deg, ${color}, transparent)`,
        }}
      />
    </div>
  );
}
