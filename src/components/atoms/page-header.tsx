import type { ReactNode } from 'react';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/**
 * Jeden nagłówek strony dla wszystkich modułów: eyebrow → tytuł z kreską →
 * opis, a po prawej (na telefonie pod spodem) akcje. Dzięki temu każdy ekran
 * zaczyna się tak samo i ma ten sam rytm pionowy.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  meta,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Cichy wiersz pod opisem (np. własny identyfikator). */
  meta?: ReactNode;
}) {
  return (
    <header className="page-header space-y-4" data-title={typeof title === 'string' ? title : undefined}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-3">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            <SketchUnderline>{title}</SketchUnderline>
          </h1>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {subtitle && <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">{subtitle}</p>}
      {meta}
      <div className="hairline" />
    </header>
  );
}
