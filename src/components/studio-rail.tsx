'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Feather, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

/**
 * Lewy panel „Pracownia" — lustrzane odbicie `FriendsRail`.
 *
 * Desktop (>= xl):  stały pasek `fixed left-3 w-60`, w lewym pasie
 *                   rezerwowanym przez `xl:px-64` w layout.tsx. Szerokość
 *                   (0.75rem + 15rem = 15.75rem) mieści się w 16rem pasa,
 *                   więc NIE zmieniamy `xl:px-64` w trzech miejscach —
 *                   symetria header / main / nav zostaje nietknięta.
 * Mobile (< xl):    FAB w lewym dolnym rogu (lustro FAB-a znajomych)
 *                   + szufladka wysuwana z lewej.
 *
 * Zawartość jest w 100% oparta o istniejące klucze słownika (nazwy modułów
 * to `nav.*`, prompt dnia to `home.prompt.1…6`, nota to `home.mentor*`) —
 * nowe stringi ograniczają się do czterech kluczy `studioRail.*`.
 */

/** Liczba promptów dnia w słownikach (`home.prompt.1` … `home.prompt.6`). */
const PROMPT_COUNT = 6;

/** Moduły w kolejności „zeszytu" — numerały zgodne z `*.module` w słowniku. */
const MODULES: ReadonlyArray<{
  href: string;
  labelKey: TranslationKey;
  num: string;
}> = [
  { href: '/stats', labelKey: 'nav.stats', num: '01' },
  { href: '/community', labelKey: 'nav.community', num: '02' },
  { href: '/chat', labelKey: 'nav.chat', num: '03' },
  { href: '/gallery', labelKey: 'nav.gallery', num: '04' },
  { href: '/profile', labelKey: 'nav.profile', num: '05' },
  { href: '/settings', labelKey: 'nav.settings', num: '06' },
];

function StudioPanel({ onClose }: { onClose?: () => void }) {
  const { t, language } = useI18n();
  const path = usePathname();
  const [today, setToday] = useState<Date | null>(null);

  // Data liczona po stronie klienta — `new Date()` w SSR zamroziłoby dzień
  // przy pierwszym renderze (ten sam powód co w `<SeasonStamp />`).
  useEffect(() => {
    setToday(new Date());
  }, []);

  const locale = language === 'pl' ? 'pl-PL' : 'en-GB';

  const day = today ? String(today.getDate()).padStart(2, '0') : '—';
  const month = today
    ? today.toLocaleDateString(locale, { month: 'long' })
    : '';
  const weekday = today
    ? today.toLocaleDateString(locale, { weekday: 'long' })
    : '';

  // Prompt dnia rotuje co dobę i jest deterministyczny — losowanie w renderze
  // psułoby hydratację i „skakało" przy każdej nawigacji.
  const promptIndex = today ? ((today.getDate() - 1) % PROMPT_COUNT) + 1 : 1;
  const promptKey = `home.prompt.${promptIndex}` as TranslationKey;

  return (
    <>
      <header className="relative flex shrink-0 items-start justify-between gap-2 px-3 pb-2.5 pt-3">
        <div className="min-w-0">
          <span className="plate-label">{t('home.eyebrow')}</span>
          <p className="mt-1.5 font-serif text-lg leading-none text-ink">
            {t('studioRail.title')}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('a11y.close')}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
          >
            <X size={13} strokeWidth={2} />
          </button>
        )}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent, var(--c-line) 15%, var(--c-line) 85%, transparent)',
          }}
        />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {/* --- Plakietka z datą („masthead" zeszytu) --------------------- */}
        <div className="flex items-end gap-2.5">
          <span className="display-numeral">{day}</span>
          <span className="min-w-0 pb-0.5">
            <span className="block truncate font-serif text-[15px] leading-tight text-ink">
              {month}
            </span>
            <span className="block truncate font-mono text-[9px] uppercase tracking-[0.2em] text-ink-muted">
              {weekday}
            </span>
          </span>
        </div>

        <span className="hairline my-3" />

        {/* --- Spis modułów (spis treści zeszytu) ------------------------ */}
        <span className="stamp-frame mb-2 text-ink-muted">
          {t('studioRail.modulesTitle')}
        </span>
        <nav aria-label={t('studioRail.modulesTitle')}>
          <ul className="mt-1 space-y-0.5">
            {MODULES.map((m) => {
              const active = path?.startsWith(m.href);
              return (
                <li key={m.href}>
                  <Link
                    href={m.href}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'group flex items-baseline gap-2 rounded-lg px-1 py-1 transition',
                      active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'font-mono text-[10px] leading-none',
                        active
                          ? 'text-primary'
                          : 'text-ink-muted/50 group-hover:text-primary/80',
                      ].join(' ')}
                    >
                      {m.num}
                    </span>
                    <span className="truncate text-[12px]">
                      {t(m.labelKey)}
                    </span>
                    <span aria-hidden className="leader" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <span className="hairline my-3" />

        {/* --- Prompt dnia ---------------------------------------------- */}
        <div className="card-atelier px-2.5 py-2">
          <span className="plate-label">{t('home.promptEyebrow')}</span>
          <p className="mt-1.5 font-serif text-[15px] leading-snug text-ink">
            {t(promptKey)}
          </p>
        </div>

        {/* --- Nota mentora ---------------------------------------------- */}
        <div className="mt-4">
          <span className="plate-label">{t('home.mentorEyebrow')}</span>
          <blockquote className="mt-1.5 border-l-2 border-primary/40 pl-2.5">
            <p className="font-serif text-[14px] italic leading-snug text-ink/90">
              {t('home.mentorQuote')}
            </p>
            <footer className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-muted/70">
              {t('home.mentorAttribution')}
            </footer>
          </blockquote>
        </div>
      </div>
    </>
  );
}

export function StudioRail() {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Nawigacja zamyka szufladkę — inaczej zostaje otwarta nad nową stroną.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const hide =
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/register') ||
    pathname?.startsWith('/auth');

  if (hide) return null;

  // Na czacie composer siedzi przy dolnej krawędzi — nie dokładamy tam FAB-a
  // (lustrzana reguła do `FriendsRail`).
  const hideFab = pathname?.startsWith('/chat');

  return (
    <>
      {/* Desktop: stały panel po lewej od breakpointu xl (>=1280 px).
          Szerokość 15rem + `left-3` = 15.75rem, czyli mieści się w 16rem
          pasa rezerwowanego przez `xl:px-64` — symetria z `FriendsRail`. */}
      <aside className="fixed bottom-[5.5rem] left-3 top-[4.75rem] z-40 hidden w-60 flex-col overflow-hidden rounded-3xl border border-line bg-surface/85 backdrop-blur-xl xl:flex">
        <StudioPanel />
      </aside>

      {/* Poniżej xl: karta-ikona otwierająca szufladkę z lewej. */}
      {!hideFab && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('studioRail.open')}
          title={t('studioRail.open')}
          className="fixed bottom-20 left-3 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface/90 text-ink shadow-xl backdrop-blur transition hover:bg-surface-2 xl:hidden"
        >
          <Feather size={16} strokeWidth={1.75} />
        </button>
      )}

      {mounted &&
        open &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex justify-start">
            <button
              type="button"
              aria-label={t('studioRail.close')}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <aside className="rail-in relative flex h-full w-full max-w-xs flex-col border-r border-line bg-canvas shadow-2xl">
              <StudioPanel onClose={() => setOpen(false)} />
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
