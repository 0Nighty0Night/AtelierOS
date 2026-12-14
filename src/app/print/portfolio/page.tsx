'use client';

import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { paginate } from '@/lib/portfolio';
import { VERSION } from '@/components/atoms/season-stamp';

interface Work {
  id: string;
  name: string | null;
  data_url: string;
  created_at: string;
}

const PER_PAGE = 4;

/** Katalog wystawy: okładka + numerowane prace; „Zapisz jako PDF” w oknie drukowania. */
export default function PortfolioPrintPage() {
  const { user } = useSession();
  const { t } = useI18n();
  const [works, setWorks] = useState<Work[]>([]);
  const [title, setTitle] = useState('');
  const [year] = useState(() => new Date().getFullYear());

  useEffect(() => {
    if (!user) return;
    createClient()
      .from('gallery_items')
      .select('id, name, data_url, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => setWorks((data ?? []) as Work[]));
  }, [user]);

  const pages = paginate(works, PER_PAGE);

  return (
    <div className="portfolio-print mx-auto max-w-[210mm]">
      <div className="print-hide mb-6 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 space-y-1">
          <span className="eyebrow">{t('export.cover')}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-primary/60"
          />
        </label>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-white"
        >
          <Printer size={14} /> {t('export.generate')}
        </button>
      </div>

      <section className="portfolio-page paper-section flex min-h-[270mm] flex-col items-center justify-center border border-line text-center">
        <h1 className="display-serif text-5xl text-ink">{title || t('export.title')}</h1>
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.3em] text-ink-muted">
          {t('export.works', { n: works.length })}
        </p>
      </section>

      {pages.map((page, p) => (
        <section key={p} className="portfolio-page flex min-h-[270mm] flex-col border border-line p-6">
          <div className="grid flex-1 grid-cols-2 gap-6">
            {page.map((w, i) => (
              <figure key={w.id} className="flex flex-col">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={w.data_url} alt="" className="max-h-[100mm] w-full object-contain" />
                <figcaption className="mt-2 font-serif text-sm italic text-ink">
                  <span className="mr-2 font-mono text-[10px] not-italic text-ink-muted">
                    {String(p * PER_PAGE + i + 1).padStart(2, '0')}
                  </span>
                  {w.name || t('export.untitled')}
                </figcaption>
              </figure>
            ))}
          </div>
          <footer className="mt-4 flex justify-between font-mono text-[10px] tracking-[0.2em] text-ink-muted">
            <span>{`01 · ${VERSION} · ${year}`}</span>
            <span>{p + 1} / {pages.length}</span>
          </footer>
        </section>
      ))}
    </div>
  );
}
