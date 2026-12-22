'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';
import type { Language } from '@/lib/i18n/types';
import { LegalLinks } from '@/components/legal/legal-links';

export interface LegalSection {
  h: string;
  p?: string;
  ul?: string[];
  /** Text after the list. */
  after?: string;
}

export interface LegalContent {
  title: string;
  intro: string;
  updated: string;
  sections: LegalSection[];
}

/** Shared layout of the terms and the privacy policy. */
export function LegalDocument({ content }: { content: Record<Language, LegalContent> }) {
  const { t, language } = useI18n();
  const doc = content[language];

  return (
    <article className="mx-auto max-w-3xl space-y-6 py-12">
      <Link href="/" className="inline-block text-sm text-primary underline underline-offset-2">
        ← {t('legal.backToApp')}
      </Link>

      <header className="space-y-2">
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">{doc.title}</h1>
        <p className="text-xs uppercase tracking-[0.2em] text-ink-muted">{doc.updated}</p>
      </header>

      <p className="text-sm leading-relaxed text-ink-muted">{doc.intro}</p>

      <div className="space-y-6 text-sm leading-relaxed text-ink-muted">
        {doc.sections.map((section, i) => (
          <section key={section.h} className="space-y-2">
            <h2 className="font-serif text-lg font-medium text-ink">
              {i + 1}. {section.h}
            </h2>
            {section.p && <p>{section.p}</p>}
            {section.ul && (
              <ul className="list-disc space-y-1 pl-5">
                {section.ul.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.after && <p>{section.after}</p>}
          </section>
        ))}
      </div>

      <LegalLinks />
    </article>
  );
}
