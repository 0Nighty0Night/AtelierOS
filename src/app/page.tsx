'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';
import { Landing } from '@/components/landing';
import { useSession } from '@/components/session-provider';

/* ============================================================================
 * Treści „dzienne” — rotują po dniu roku. Kiedyś trafią do Supabase, dziś
 * są redakcyjną bazą, którą łatwo podmienić na realną listę z bazy.
 * ========================================================================== */

const PROMPT_KEYS: readonly TranslationKey[] = [
  'home.prompt.1',
  'home.prompt.2',
  'home.prompt.3',
  'home.prompt.4',
  'home.prompt.5',
  'home.prompt.6',
];

interface Opening {
  number: string;
  eyebrow: TranslationKey;
  title: TranslationKey;
  body: TranslationKey;
  cta: TranslationKey;
  href: string;
}

const OPENINGS: readonly Opening[] = [
  {
    number: '01',
    eyebrow: 'home.wall.galleryEyebrow',
    title: 'home.wall.galleryTitle',
    body: 'home.wall.galleryBody',
    cta: 'home.wall.galleryCta',
    href: '/gallery',
  },
  {
    number: '02',
    eyebrow: 'home.wall.communityEyebrow',
    title: 'home.wall.communityTitle',
    body: 'home.wall.communityBody',
    cta: 'home.wall.communityCta',
    href: '/community',
  },
  {
    number: '03',
    eyebrow: 'home.wall.chatEyebrow',
    title: 'home.wall.chatTitle',
    body: 'home.wall.chatBody',
    cta: 'home.wall.chatCta',
    href: '/chat',
  },
];

interface BoardItem {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  whenKey: TranslationKey;
  href: string;
}

const BOARD_ITEMS: readonly BoardItem[] = [
  {
    titleKey: 'home.board.item1Title',
    bodyKey: 'home.board.item1Body',
    whenKey: 'home.board.item1When',
    href: '/community',
  },
  {
    titleKey: 'home.board.item2Title',
    bodyKey: 'home.board.item2Body',
    whenKey: 'home.board.item2When',
    href: '/settings',
  },
  {
    titleKey: 'home.board.item3Title',
    bodyKey: 'home.board.item3Body',
    whenKey: 'home.board.item3When',
    href: '/gallery',
  },
];

/**
 * Trzy krótkie notatki ze studia — redakcyjna warstwa inspiracji, w duchu
 * obyczajów pracowni rysunkowej („brzydkie szkice", „jeden gest dziennie",
 * „kopiuj starych mistrzów"). Treść siedzi w słowniku, tu tylko wskaźniki.
 */
interface StudioNote {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  tagKey: TranslationKey;
}

const STUDIO_NOTES: readonly StudioNote[] = [
  {
    titleKey: 'home.notes.item1Title',
    bodyKey: 'home.notes.item1Body',
    tagKey: 'home.notes.item1Tag',
  },
  {
    titleKey: 'home.notes.item2Title',
    bodyKey: 'home.notes.item2Body',
    tagKey: 'home.notes.item2Tag',
  },
  {
    titleKey: 'home.notes.item3Title',
    bodyKey: 'home.notes.item3Body',
    tagKey: 'home.notes.item3Tag',
  },
];

/* ============================================================================
 * Helpery czasu — czysto lokalne, żeby strona „oddychała” każdego dnia bez
 * backendu. `useEffect` w komponencie pilnuje, żeby wartość pochodziła
 * z przeglądarki (SSR nie zamraża daty na etapie builda).
 * ========================================================================== */

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

function pickGreetingKey(now: Date): TranslationKey {
  const h = now.getHours();
  if (h < 12) return 'home.greetingMorning';
  if (h < 17) return 'home.greetingAfternoon';
  if (h < 22) return 'home.greetingEvening';
  return 'home.greetingNight';
}

function intlLocale(language: 'pl' | 'en'): string {
  return language === 'pl' ? 'pl-PL' : 'en-US';
}

function formatLongDate(now: Date, language: 'pl' | 'en'): string {
  // `day: numeric` + `month: long` → „14 marca” / „March 14”.
  return new Intl.DateTimeFormat(intlLocale(language), {
    day: 'numeric',
    month: 'long',
  }).format(now);
}

function formatWeekday(now: Date, language: 'pl' | 'en'): string {
  return new Intl.DateTimeFormat(intlLocale(language), {
    weekday: 'long',
  }).format(now);
}

/* ============================================================================
 * Komponent strony.
 * ========================================================================== */

export default function Home() {
  const { user, loading } = useSession();
  // Gość widzi landing; zalogowany — dotychczasową stronę dnia. Podczas wczytywania sesji — pusty blok (bez migania).
  if (loading) return <div className="min-h-[60vh]" />;
  return user ? <MemberHome /> : <Landing />;
}

function MemberHome() {
  const { t, language } = useI18n();

  // `useState(() => new Date())` daje spójne SSR + pierwszą klatkę; `useEffect`
  // podmienia na „prawdziwy” czas przeglądarki (i odświeża co minutę, żeby
  // powitanie i numer wydania nie zamarzały, gdy ktoś zostawi kartę na noc).
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const [copied, setCopied] = useState(false);

  const dayOfYear = getDayOfYear(now);
  const issueLabel = String(dayOfYear).padStart(3, '0');
  const greetingKey = pickGreetingKey(now);
  const promptKey = PROMPT_KEYS[dayOfYear % PROMPT_KEYS.length];
  const promptText = t(promptKey);
  const formattedDate = formatLongDate(now, language);
  const formattedWeekday = formatWeekday(now, language);
  // Numer tygodnia liczony z dnia roku — wyzwanie „rotuje" co dobę bez
  // backendu i bez hydration-mismatch (bazuje na `useState(new Date())`).
  const weekNumber = Math.max(1, Math.ceil(dayOfYear / 7));

  const handleCopy = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Cichy fallback — gdyby przeglądarka odmówiła dostępu do schowka,
      // użytkownik i tak widzi prompt i może go zaznaczyć ręcznie.
      setCopied(false);
    }
  }, [promptText]);

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* =====================================================================
       * HERO — redakcyjny otwieracz „papieru i atramentu”.
       * .paper-section nakłada teksturę szumu SVG (mix-blend overlay),
       * więc sekcja czyta się jak zadrukowana strona, nie jak panel SaaS.
       * =================================================================== */}
      <section className="paper-section relative overflow-hidden rounded-[1.6rem] border border-line bg-surface p-6 sm:p-10 md:p-12">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="eyebrow">
            {t('home.eyebrow')} · {t('home.issuePrefix')} {issueLabel}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/80">
            {formattedDate} · {formattedWeekday}
          </p>
        </div>

        <p className="mt-8 font-serif text-lg italic text-primary/80 sm:text-xl">
          {t(greetingKey)}
        </p>

        <h1 className="mt-3 font-serif text-4xl leading-[1.05] tracking-tight text-ink sm:text-5xl md:text-6xl">
          {t('home.heroTitlePrefix')}{' '}
          <SketchUnderline className="text-accent">
            {t('home.heroTitleUnderline')}
          </SketchUnderline>
        </h1>

        <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-muted">
          {t('home.heroSubtitle')}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/stats"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            {t('home.heroCta')}
            <ArrowRight size={14} strokeWidth={2} />
          </Link>
          <Link
            href="#manifesto"
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/60 px-5 py-2.5 text-sm text-ink transition hover:border-primary/60 hover:text-primary"
          >
            {t('home.heroCtaSecondary')}
          </Link>
        </div>
      </section>

      <Ornament />

      {/* =====================================================================
       * „DZIŚ W ATELIER” — data + dzień tygodnia + numer wydania obok
       * karty promptu dnia. Wszystko realne, wszystko pochodne od `new Date()`.
       * =================================================================== */}
      <section>
        <p className="eyebrow">{t('home.todayEyebrow')}</p>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <p className="display-serif text-3xl text-ink sm:text-4xl">
            {formattedDate}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/80">
            {formattedWeekday} · {t('home.issuePrefix')} {issueLabel}
          </p>
        </div>

        <div className="paper-section relative mt-8 overflow-hidden rounded-[1.4rem] border border-line bg-surface p-5 sm:p-7">
          <p className="eyebrow">{t('home.promptEyebrow')}</p>
          <p className="mt-4 font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
            {promptText}
          </p>
          <p className="mt-3 text-xs text-ink-muted/70">
            {t('home.promptHint')}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-canvas/60 px-3.5 py-1.5 text-[11px] font-medium text-ink-muted transition hover:border-primary/60 hover:text-primary"
          >
            {copied ? (
              <Check size={12} strokeWidth={2} />
            ) : (
              <Copy size={12} strokeWidth={2} />
            )}
            {copied ? t('home.promptCopied') : t('home.promptCopy')}
          </button>
        </div>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * ŚCIANA SZKICÓW — trzy „wejścia”, każde realnie prowadzi do sekcji.
       * =================================================================== */}
      <section>
        <p className="eyebrow">{t('home.wallEyebrow')}</p>
        <h2 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
          {t('home.wallTitle')}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('home.wallSubtitle')}
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {OPENINGS.map((opening) => (
            <Link
              key={opening.number}
              href={opening.href}
              className="card-atelier group flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="eyebrow">{t(opening.eyebrow)}</span>
                  <span className="display-serif text-4xl text-ink-muted/40">
                    {opening.number}
                  </span>
                </div>
                <h3 className="mt-5 font-serif text-2xl leading-tight text-ink group-hover:text-primary">
                  {t(opening.title)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {t(opening.body)}
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-primary group-hover:text-accent">
                {t(opening.cta)}
                <ArrowRight size={12} strokeWidth={2} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * WYZWANIE TYGODNIA — rytuał społeczności rysunkowej (jak Inktober,
       * character challenge). Numer tygodnia liczony z dnia roku, więc sekcja
       * „żyje" sama bez backendu; tag jest stałą redakcyjną.
       * =================================================================== */}
      <section className="paper-section relative overflow-hidden rounded-[1.6rem] border border-line bg-surface p-6 sm:p-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <p className="eyebrow">{t('home.challengeEyebrow')}</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/80">
            {t('home.challengeWeek', { n: weekNumber })}
          </p>
        </div>

        <h2 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
          {t('home.challengeTitle')}
        </h2>

        <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-muted">
          {t('home.challengeBody')}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/community"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            {t('home.challengeCta')}
            <ArrowRight size={14} strokeWidth={2} />
          </Link>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
            {t('home.challengeTag')}
          </span>
        </div>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * CYTAT OD MENTORA — redakcyjna pauza. Duży serif, cichy akcent.
       * =================================================================== */}
      <section className="px-2 py-2 text-center">
        <p className="eyebrow justify-center">{t('home.mentorEyebrow')}</p>
        <span
          aria-hidden
          className="mx-auto mt-4 block font-serif text-6xl leading-none text-accent/50"
        >
          “
        </span>
        <blockquote className="mx-auto mt-2 max-w-2xl font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
          {t('home.mentorQuote')}
        </blockquote>
        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/80">
          {t('home.mentorAttribution')}
        </p>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * DWA ATELIER (plan §15 #9) — jasno, że można tu być bez AI.
       * =================================================================== */}
      <section className="space-y-6">
        <div className="space-y-2 text-center">
          <p className="eyebrow justify-center">{t('home.ateliersEyebrow')}</p>
          <h2 className="display-serif text-3xl text-ink sm:text-4xl">{t('home.ateliersTitle')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['mentor', 'community'] as const).map((mode) => (
            <div key={mode} className="card-atelier paper-section space-y-3 border border-line bg-surface/70 p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">
                Atelier OS · {t(`workspace.${mode}.tag`)}
              </p>
              <h3 className="font-serif text-2xl text-ink">{t(`workspace.${mode}.name`)}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{t(`workspace.${mode}.desc`)}</p>
            </div>
          ))}
        </div>
        <p className="text-center font-serif text-lg italic text-ink">{t('home.ateliersNote')}</p>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * TABLICA OGŁOSZEŃ — 3 krótkie wpisy, każdy realnie prowadzi do
       * właściwego miejsca. Editorial rhythm: tytuł + body + „time ago”.
       * =================================================================== */}
      <section>
        <p className="eyebrow">{t('home.boardEyebrow')}</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/70">
          {t('home.boardSubtitle')}
        </p>

        <ul className="mt-5 divide-y divide-line/60 border-t border-line/60">
          {BOARD_ITEMS.map((item) => (
            <li key={item.titleKey}>
              <Link
                href={item.href}
                className="group flex items-baseline justify-between gap-4 py-4"
              >
                <span className="min-w-0">
                  <span className="font-serif text-lg text-ink transition-colors group-hover:text-primary">
                    {t(item.titleKey)}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-muted">
                    {t(item.bodyKey)}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted/70">
                  {t(item.whenKey)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * NOTATKIN PRACOWNI — trzy krótkie redakcyjne fragmenty, ukłon w stronę
       * obyczajów art community. Numerały i tagi czytają się jak strony
       * zeszytu („01 · practice"). Siatka 3 kolumn, każda karta to
       * `card-atelier` — asymetryczne promienie zamiast jednolitej siatki.
       * =================================================================== */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="eyebrow">{t('home.notesEyebrow')}</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/70">
            {t('home.notesSubtitle')}
          </p>
        </div>
        <h2 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
          {t('home.notesTitle')}
        </h2>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {STUDIO_NOTES.map((note, index) => (
            <article
              key={note.titleKey}
              className="card-atelier flex flex-col gap-3 p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="plate-label">{t(note.tagKey)}</span>
                <span className="display-serif text-2xl leading-none text-ink-muted/40">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="font-serif text-xl leading-tight text-ink">
                {t(note.titleKey)}
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                {t(note.bodyKey)}
              </p>
            </article>
          ))}
        </div>
      </section>

      <hr className="hairline" />

      {/* =====================================================================
       * MANIFEST — dłuższy blok tekstu, drop-cap, serif w tle.
       * Sekcja ma `id="manifesto"`, bo CTA z hero do niej linkuje.
       * =================================================================== */}
      <section id="manifesto">
        <p className="eyebrow">{t('home.manifestoEyebrow')}</p>
        <h2 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
          {t('home.manifestoTitle')}
        </h2>
        <p className="drop-cap mt-6 text-base leading-relaxed text-ink-muted">
          {t('home.manifestoBody')}
        </p>
        <p className="mt-4 font-serif text-sm italic text-ink-muted/80">
          {t('home.manifestoFooter')}
        </p>
      </section>

      <Ornament />

      {/* =====================================================================
       * ZAMKNIĘCIE — dwa CTA, oba funkcjonalne: mentor i nowa praca.
       * =================================================================== */}
      <section className="paper-section relative overflow-hidden rounded-[1.6rem] border border-line bg-surface p-6 text-center sm:p-10">
        <p className="eyebrow">{t('home.ctaEyebrow')}</p>
        <h2 className="mt-4 font-serif text-3xl text-ink sm:text-4xl">
          {t('home.ctaTitle')}
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
          {t('home.ctaBody')}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/chat"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            {t('home.ctaPrimary')}
            <ArrowRight size={14} strokeWidth={2} />
          </Link>
          <Link
            href="/community/new"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-5 py-2.5 text-sm text-ink transition hover:border-primary/60 hover:text-primary"
          >
            {t('home.ctaSecondary')}
          </Link>
        </div>
      </section>
    </div>
  );
}
