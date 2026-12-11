'use client';

import { Loader2 } from 'lucide-react';
import type { CalendarCell } from '@/lib/challenges';
import { useI18n } from '@/lib/i18n/context';

interface ChallengeGridProps {
  cells: CalendarCell[];
  onToggle: (day: number, nextDone: boolean) => void;
  busyDay: number | null;
}

/**
 * Deterministyczne „stempelki" — mały obrót zależny od dnia w zakresie
 * ok. −3.5…+4.5°. Ten sam dzień zawsze daje ten sam kąt, więc między
 * renderami nie ma migotania (w przeciwieństwie do `Math.random()`).
 */
function stampAngle(day: number): number {
  return ((day * 13) % 8) - 3.5;
}

/**
 * Siatka dni wyzwania.
 *
 * Komponent jest czysto prezentacyjny — całą arytmetykę (co jest „dziś",
 * co „przyszłe", co „odhaczone") dostaje z `buildCalendar` w `challenges.ts`.
 * Dzięki temu nie ma tu duplikacji warunków z UI listy.
 *
 * Stany wizualne (zgodnie z backlogiem #9):
 *   • past-done / today-done → „stempel": `bg-primary` + `ring-2 ring-canvas`
 *     + deterministyczny obrót (jak liczniki SocialHub z CLAUDE.md),
 *   • today-open             → „kółko ołówkiem": `border-dashed`,
 *   • past-open              → neutralny bloczek, klikalny,
 *   • future                 → wygaszony, `disabled`.
 */
export function ChallengeGrid({
  cells,
  onToggle,
  busyDay,
}: ChallengeGridProps) {
  const { t } = useI18n();

  if (cells.length === 0) return null;

  return (
    <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
      {cells.map((cell) => {
        const isDone =
          cell.state === 'past-done' || cell.state === 'today-done';
        const isFuture = cell.state === 'future';
        const busy = busyDay === cell.day;
        const disabled = !cell.canToggle || busy;

        const stateClasses = isDone
          ? 'border-primary/60 bg-primary text-white ring-2 ring-canvas'
          : cell.isToday
          ? 'border-dashed border-ink/70 bg-transparent text-ink'
          : isFuture
          ? 'border-line/40 bg-transparent text-ink-muted/40'
          : 'border-line bg-surface-2/40 text-ink-muted hover:border-primary/40 hover:text-ink';

        return (
          <button
            key={cell.day}
            type="button"
            onClick={() => onToggle(cell.day, !isDone)}
            aria-pressed={isDone}
            aria-label={t('challenge.dayAria', { n: cell.day })}
            disabled={disabled}
            style={
              isDone
                ? { transform: `rotate(${stampAngle(cell.day)}deg)` }
                : undefined
            }
            className={[
              'relative flex aspect-square items-center justify-center rounded-full border font-mono text-xs transition',
              'disabled:cursor-not-allowed',
              stateClasses,
            ].join(' ')}
          >
            {busy ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              cell.day
            )}
          </button>
        );
      })}
    </div>
  );
}
