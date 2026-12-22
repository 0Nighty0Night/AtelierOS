'use client';

import { AdminViewSwitch } from '@/components/admin-view-switch';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { DiscordIcon } from '@/components/discord-sign-in';
import { DISCORD_INVITE } from '@/lib/discord';
import { usePathname } from 'next/navigation';
import { LogOut, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { logDrawingSession } from '@/lib/sessions-client';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { visibleIn } from '@/lib/workspace';

/**
 * Lewy panel „Pracownia" — GŁÓWNE centrum nawigacji aplikacji.
 *
 * Po likwidacji dolnego doku `<nav>` z `nav.tsx` (moduły 01–06) to jedyne
 * miejsce, z którego użytkownik przeskakuje między sekcjami. Pasek jest
 * widoczny na desktopie (>= xl) jako stały panel po lewej; poniżej xl
 * otwiera się jako szufladka wysuwana z lewej (FAB w lewym dolnym rogu).
 *
 * Desktop (>= xl):  stały pasek `fixed left-3 w-64`, w lewym pasie
 *                   rezerwowanym przez `xl:px-72` w layout.tsx. Szerokość
 *                   (0.75rem + 16rem = 16.75rem) mieści się w 18rem pasa,
 *                   więc NIE zmieniamy `xl:px-72` — symetria header / main
 *                   (i `FriendsRail` po prawej) zostaje nietknięta.
 * Mobile (< xl):    FAB w lewym dolnym rogu (lustro FAB-a znajomych)
 *                   + szufladka wysuwana z lewej. FAB i szufladka
 *                   respektują safe-area (notch, pasek gestów) — patrz
 *                   `.safe-area-fab` i `.safe-area-drawer` w globals.css.
 *
 * ─── Skala typograficzna (pass czytelności) ──────────────────────────────
 * Panel jest wąski (16rem), więc treść była wcześniej bardzo drobna:
 * etykiety modułów 12 px, numerały 10 px, podpisy redakcyjne 9 px.
 * Podnieśliśmy CAŁĄ skalę o ~1 px (moduły 13 px, numerały 11 px, timer
 * 26 px, prompt 16 px) i zwiększyliśmy wiersze (`py-1` → `py-1.5`), żeby
 * większy tekst nie zlewał się w blok. Szerokości paneli NIE ruszamy —
 * zmiana `w-*` bez analogicznej zmiany `xl:px-72` w layout.tsx / nav.tsx
 * rozjechałaby wspólną oś strony (patrz CLAUDE.md, „Wspólna oś strony”).
 *
 * Kolejność treści: NAWIGACJA najpierw (spis modułów + panel admina),
 * potem skróty i narzędzia (szybkie akcje, sesja rysowania), a redakcyjne
 * dodatki (data / prompt / wyzwanie / nota mentora) na końcu. Pasek jest
 * „głównym centrum nawigacji", więc akcje służące do pracy muszą być
 * w zasięgu oka, nawet kosztem przesunięcia daty „masthead-u" w dół.
 *
 * Zawartość jest w 100% oparta o klucze słownika. Sekcje „Szybkie akcje"
 * i „Wyzwanie tygodnia" korzystają z ISTNIEJĄCYCH kluczy (`stats.*`,
 * `home.challenge*`); nowe klucze w `dictionaries/en.ts` dodano wyłącznie
 * dla timera sesji (`studioRail.timer*`).
 *
 * Sesja rysowania (timer 25 min) jest stanem podniesionym do `StudioRail`
 * (nie `StudioPanel`) — panel renderuje się DWA RAZY (stały pasek na xl
 * i szufladka mobilna), więc stan lokalny dałby dwa niezależne zegary.
 *
 * ─── Logowanie sesji do bazy ─────────────────────────────────────────────
 * Czas wysyłany do `drawing_sessions` liczymy jako
 * `SESSION_SECONDS - remaining`, czyli REALNIE odliczone sekundy.
 * NIE używamy różnicy zegarowej `Date.now() - startedAt` — wliczałaby
 * pauzy (użytkownik mógł narysować 5 min, zrobić 30 min pauzy, kliknąć
 * „reset" i system zalogowałby pełne 25 min). Interwał po prostu nie
 * tyka, gdy `running === false`, więc `remaining` jest jedynym źródłem
 * prawdy o faktycznie przepracowanym czasie.
 *
 * `sessionStarted` (boolean) pełni rolę flagi „sesja w toku" — potrzebnej
 * m.in. po to, żeby efekt przy `remaining === 0` nie zalogował sesji
 * od razu po ponownym zalogowaniu użytkownika (gdy timer już wcześniej
 * dobił do zera i zastał `user === null`).
 *
 * `loggedRef` (useRef, NIE state) zabezpiecza przed podwójnym logiem
 * w rzadkim wyścigu: „timer dobija 0 → user natychmiast klika Reset
 * zanim odpali się efekt". Obie ścieżki patrzą na tę samą flagę, więc
 * tylko jedna z nich faktycznie wywoła `logDrawingSession`.
 */

/** Liczba promptów dnia w słownikach (`home.prompt.1` … `home.prompt.6`). */
const PROMPT_COUNT = 6;

/** Długość sesji rysowania w sekundach — 25 minut, bez telefonu. */
const SESSION_SECONDS = 25 * 60;

/** Poniżej tego progu nie logujemy sesji do bazy (testowe kliknięcia). */
const MIN_LOG_SECONDS = 60;

/**
 * Moduły w kolejności „zeszytu".
 *
 * NUMER POZYCJI NIE JEST CZĘŚCIĄ DANYCH — liczymy go z indeksu tablicy
 * (`01`, `02`, … w kolejności renderowania). Wcześniej każdy wpis nosił
 * własne pole `num`, a numerał `07` był „zarezerwowany" na panel admina,
 * który i tak renderuje się osobno, bez numeru. Efekt był widoczny w UI:
 * po `06` szło od razu `08`, bo siódemka wypadała z listy. Liczenie
 * z indeksu likwiduje tę dziurę i sprawia, że numeracja nie rozjedzie
 * się przy wstawieniu nowego modułu w środku tablicy.
 *
 * Panel admina (`/admin`) NIE JEST modułem — renderuje się pod listą,
 * bez numerału, z glifem `★` w kolumnie numerału (patrz niżej,
 * `isAdmin && …`). Dzięki temu `06` sąsiaduje z `07`, a nie z `08`.
 *
 * Numerały muszą odpowiadać `*.module` w słowniku (`stats.module`,
 * `practice.module`, …) — zmiana kolejności tutaj bez zmiany stringów
 * w `dictionaries/en.ts` / `pl.ts` rozjedzie pasek z nagłówkami stron.
 */
/** Zdarzenie okna otwierające szufladkę Pracowni (z dolnego paska zakładek). */
export const OPEN_STUDIO_EVENT = 'atelier:open-studio';

export const MODULES: ReadonlyArray<{
  href: string;
  labelKey: TranslationKey;
}> = [
  { href: '/stats', labelKey: 'nav.stats' },
  { href: '/community', labelKey: 'nav.community' },
  { href: '/chat', labelKey: 'nav.chat' },
  // Wariant Community: krytyka rówieśnicza w miejscu mentora (ten sam numer 03).
  { href: '/critique', labelKey: 'nav.critique' },
  { href: '/gallery', labelKey: 'nav.gallery' },
  { href: '/profile', labelKey: 'nav.profile' },
  // #5 z BACKLOG.md — dziennik praktyki.
  { href: '/practice', labelKey: 'nav.practice' },
  // #9 z BACKLOG.md — wyzwania 30-dniowe.
  { href: '/challenges', labelKey: 'nav.challenges' },
  // #10 z BACKLOG.md — referencje / mood board.
  { href: '/references', labelKey: 'nav.references' },
  // Ustawienia, a za nimi samouczek (/guide) — zawsze na końcu.
  { href: '/settings', labelKey: 'nav.settings' },
  // Samouczek pod Ustawieniami — mniej użytkowy, więc na samym końcu.
  { href: '/guide', labelKey: 'nav.guide' },
];

/**
 * Skróty „szybkich akcji" — rzeczy, po które sięga się kilka razy dziennie,
 * a które są o jedno kliknięcie dalej niż moduły. Etykiety pochodzą z
 * istniejących kluczy `stats.action*` (te same co na pulpicie Statystyk).
 */
const QUICK_ACTIONS: ReadonlyArray<{
  href: string;
  labelKey: TranslationKey;
}> = [
  { href: '/chat', labelKey: 'stats.actionTask' },
  { href: '/critique/new', labelKey: 'critique.share' },
  { href: '/community/new', labelKey: 'stats.actionAddWork' },
  { href: '/gallery', labelKey: 'stats.actionGallery' },
];

/** Stan sesji rysowania trzymany wyżej — patrz komentarz przy `StudioRail`. */
interface SessionTimer {
  remaining: number;
  running: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
}

/** `MM:SS` — zawsze dwie cyfry, żeby zegar nie „skakał" szerokością. */
function formatClock(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}`;
}

/** Numerał pozycji w spisie modułów: `1` → `01`. */
function formatOrdinal(position: number): string {
  return String(position).padStart(2, '0');
}

function StudioPanel({
  onClose,
  isAdmin,
  timer,
}: {
  onClose?: () => void;
  isAdmin: boolean;
  timer: SessionTimer;
}) {
  const { t, language } = useI18n();
  const path = usePathname();
  const mode = useSession().workspaceMode ?? 'mentor';
  // Pozycje tylko jednego wariantu (plan §12.2) — numeracja liczy się po filtrze.
  const modules = MODULES.filter((m) => visibleIn(m.href, mode));
  const quickActions = QUICK_ACTIONS.filter((a) => visibleIn(a.href, mode));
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

  const adminActive = path?.startsWith('/admin');

  const timerActive = timer.running;
  const timerFinished = timer.remaining === 0;
  const timerStarted = timer.remaining < SESSION_SECONDS;

  const timerStartLabel = timerStarted
    ? t('studioRail.timerResume')
    : t('studioRail.timerStart');

  return (
    <>
      <header className="relative flex shrink-0 items-start justify-between gap-2 px-3.5 pb-3 pt-3.5">
        <div className="min-w-0">
          <span className="plate-label">{t('home.eyebrow')}</span>
          <p className="mt-1.5 font-serif text-xl leading-none text-ink">
            {t('studioRail.title')}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('a11y.close')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
          >
            <X size={14} strokeWidth={2} />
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

      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3.5">
        {/* --- Spis modułów (główna nawigacja) --------------------------- */}
        <span className="stamp-frame mb-2.5 text-ink-muted">
          {t('studioRail.modulesTitle')}
        </span>
        <nav aria-label={t('studioRail.modulesTitle')}>
          <ul className="mt-1.5 space-y-1">
            {modules.map((m, index) => {
              const active = path?.startsWith(m.href);
              // Numerał z pozycji w tablicy, nie z danych — patrz komentarz
              // przy `MODULES` (likwiduje dziurę „06 → 08").
              const num = formatOrdinal(index + 1);
              return (
                <li key={m.href}>
                  <Link
                    href={m.href}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'group flex items-baseline gap-2.5 rounded-lg px-1.5 py-2.5 transition xl:py-1.5',
                      active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'font-mono text-[11px] leading-none',
                        active
                          ? 'text-primary'
                          : 'text-ink-muted/60 group-hover:text-primary/80',
                      ].join(' ')}
                    >
                      {num}
                    </span>
                    <span className="truncate text-[13px]">
                      {t(m.labelKey)}
                    </span>
                    <span aria-hidden className="leader" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Panel admina dokładamy TYLKO adminowi i CELOWO poza listą
            modułów: to nie jest moduł z numerem, tylko narzędzie na dole
            nawigacji. Glif `★` siedzi w kolumnie numerału, więc etykieta
            dalej alignuje się z modułami — ale żadnej cyfry tu nie ma,
            dzięki czemu numeracja modułów zostaje ciągła. */}
        {isAdmin && (
          <nav aria-label={t('admin.openAdminPanel')} className="mt-1.5">
            <Link
              href="/admin"
              aria-current={adminActive ? 'page' : undefined}
              className={[
                'group flex items-baseline gap-2.5 rounded-lg px-1.5 py-2.5 transition xl:py-1.5',
                adminActive ? 'text-ink' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              <span
                aria-hidden
                className={[
                  'font-mono text-[11px] leading-none',
                  adminActive
                    ? 'text-primary'
                    : 'text-ink-muted/60 group-hover:text-primary/80',
                ].join(' ')}
              >
                ★
              </span>
              <span className="truncate text-[13px]">
                {t('admin.openAdminPanel')}
              </span>
              <span aria-hidden className="leader" />
            </Link>
            <div className="mt-1.5 px-1.5"><AdminViewSwitch /></div>
          </nav>
        )}

        <span className="hairline my-3.5" />

        {/* --- Szybkie akcje -------------------------------------------- */}
        <span className="stamp-frame mb-2.5 text-ink-muted">
          {t('stats.quickActions')}
        </span>
        <ul className="mt-1.5 space-y-1">
          {quickActions.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                className="group flex items-baseline gap-2.5 rounded-lg px-1.5 py-1.5 text-ink-muted transition hover:text-ink"
              >
                <span
                  aria-hidden
                  className="font-mono text-[11px] leading-none text-ink-muted/60 group-hover:text-primary/80"
                >
                  →
                </span>
                <span className="truncate text-[13px]">{t(a.labelKey)}</span>
                <span aria-hidden className="leader" />
              </Link>
            </li>
          ))}
        </ul>

        <span className="hairline my-3.5" />

        {/* --- Sesja rysowania (timer 25 min) --------------------------- */}
        <span className="plate-label">{t('studioRail.timerTitle')}</span>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span
            className="font-mono text-[26px] leading-none text-ink"
            // Zegar musi mieć stałą szerokość cyfr — inaczej przy zmianie
            // z 09:59 na 10:00 przeskakuje o kilka pikseli.
            style={{ fontFeatureSettings: "'tnum' 1, 'lnum' 1" }}
          >
            {formatClock(timer.remaining)}
          </span>
          <div className="flex items-center gap-1.5">
            {timerActive ? (
              <button
                type="button"
                onClick={timer.onPause}
                aria-label={t('studioRail.timerPause')}
                title={t('studioRail.timerPause')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
              >
                <Pause size={12} strokeWidth={2} />
              </button>
            ) : (
              <button
                type="button"
                onClick={timer.onStart}
                aria-label={timerStartLabel}
                title={timerStartLabel}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90"
              >
                <Play size={12} strokeWidth={2} />
              </button>
            )}
            <button
              type="button"
              onClick={timer.onReset}
              aria-label={t('studioRail.timerReset')}
              title={t('studioRail.timerReset')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
            >
              <RotateCcw size={12} strokeWidth={2} />
            </button>
          </div>
        </div>
        <p
          className={[
            'mt-2 text-[11px] leading-snug',
            timerFinished ? 'text-primary' : 'text-ink-muted/85',
          ].join(' ')}
        >
          {timerFinished
            ? t('studioRail.timerDone')
            : t('studioRail.timerHint')}
        </p>

        <span className="hairline my-3.5" />

        {/* --- Plakietka z datą („masthead" zeszytu) -------------------- */}
        <div className="flex items-end gap-2.5">
          <span className="display-numeral">{day}</span>
          <span className="min-w-0 pb-0.5">
            <span className="block truncate font-serif text-[16px] leading-tight text-ink">
              {month}
            </span>
            <span className="block truncate font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {weekday}
            </span>
          </span>
        </div>

        <span className="hairline my-3.5" />

        {/* --- Prompt dnia ---------------------------------------------- */}
        <div className="card-atelier px-3 py-2.5">
          <span className="plate-label">{t('home.promptEyebrow')}</span>
          <p className="mt-2 font-serif text-[16px] leading-snug text-ink">
            {t(promptKey)}
          </p>
        </div>

        {/* --- Wyzwanie tygodnia ---------------------------------------- */}
        <div className="mt-4">
          <span className="plate-label">{t('home.challengeEyebrow')}</span>
          <p className="mt-2 font-serif text-[16px] leading-snug text-ink">
            {t('home.challengeTitle')}
          </p>
          <p className="mt-1.5 text-[12px] leading-snug text-ink-muted">
            {t('home.challengeBody')}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted/80">
              {t('home.challengeTag')}
            </span>
            <Link
              href="/challenges"
              className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary transition hover:text-accent"
            >
              {t('home.challengeCta')} →
            </Link>
          </div>
        </div>

        {/* --- Discord --------------------------------------------------- */}
        <a
          href={DISCORD_INVITE}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 transition hover:bg-surface-2"
        >
          <DiscordIcon size={18} />
          <span className="min-w-0">
            <span className="block font-serif text-[15px] leading-tight text-ink">{t('discord.join')}</span>
            <span className="block text-[11px] leading-snug text-ink-muted">{t('discord.joinBody')}</span>
          </span>
        </a>

        {/* --- Nota mentora ---------------------------------------------- */}
        <div className="mt-4">
          <span className="plate-label">
            {t(mode === 'community' ? 'critique.manifestEyebrow' : 'home.mentorEyebrow')}
          </span>
          <blockquote className="mt-2 border-l-2 border-primary/40 pl-2.5">
            <p className="font-serif text-[15px] italic leading-snug text-ink/90">
              {t(mode === 'community' ? 'critique.manifestQuote' : 'home.mentorQuote')}
            </p>
            <footer className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/80">
              {t(mode === 'community' ? 'critique.manifestAttribution' : 'home.mentorAttribution')}
            </footer>
          </blockquote>
        </div>
      </div>
    </>
  );
}

export function StudioRail() {
  const { t } = useI18n();
  const { user, isAdmin, signOut } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Timer sesji rysowania trzymamy TUTAJ, nie w `StudioPanel` — panel
  // renderuje się dwa razy (stały pasek na xl + szufladka na mobile),
  // więc stan lokalny dałby dwa niezależne zegary rozjeżdżające się
  // po otwarciu szufladki.
  const [remaining, setRemaining] = useState(SESSION_SECONDS);
  const [running, setRunning] = useState(false);
  // `sessionStarted` — flaga „sesja w toku". Odróżnia `remaining === 0`
  // PO faktycznie odliczonej sesji od `remaining === 0`, które mogło się
  // pojawić np. po ponownym zalogowaniu użytkownika — bez tej flagi
  // efekt przy `remaining === 0` zalogowałby 1500 s nawet jeśli sesja
  // została już wcześniej rozliczona (albo w ogóle nie powinna być).
  const [sessionStarted, setSessionStarted] = useState(false);
  // `loggedRef` zamiast stanu — potrzebujemy synchronicznego sprawdzenia
  // w dwóch miejscach naraz (finish-efekt + reset), żeby wykluczyć
  // podwójny insert w wyścigu „timer dobija 0, user klika Reset".
  const loggedRef = useRef(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((r) => (r <= 1 ? 0 : r - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  // Dobicie do zera: zatrzymaj zegar i zaloguj sesję — ale tylko jeśli
  // faktycznie trwała i `user` jest znany. `loggedRef` pilnuje, żeby nie
  // wstawić dwóch wierszy, jeśli efekt wystrzeli ponownie (np. po
  // zmianie referencji `user`).
  useEffect(() => {
    if (remaining !== 0) return;
    setRunning(false);
    if (user && sessionStarted && !loggedRef.current) {
      loggedRef.current = true;
      // Celowo bez `await` — nie blokujemy UI. Błąd bazy jest ignorowany
      // (timer nie powinien się wywalać przez problem sieciowy).
      logDrawingSession(SESSION_SECONDS).catch(() => {});
    }
    setSessionStarted(false);
  }, [remaining, sessionStarted, user]);

  const timer: SessionTimer = {
    remaining,
    running,
    onStart: () => {
      setRemaining((r) => (r === 0 ? SESSION_SECONDS : r));
      // Start nowej sesji = re-arm flagi. Jeśli user tylko wznawia po
      // pauzie, to i tak trafiamy tutaj — `loggedRef.current = false` jest
      // wtedy no-opem (było już `false`).
      loggedRef.current = false;
      setSessionStarted(true);
      setRunning(true);
    },
    onPause: () => setRunning(false),
    onReset: () => {
      // Realny czas rysowania = to, co zegar faktycznie odliczył.
      // Pauzy nie są wliczane, bo interwał po prostu nie tyka.
      const drawn = SESSION_SECONDS - remaining;
      if (
        user &&
        sessionStarted &&
        drawn >= MIN_LOG_SECONDS &&
        !loggedRef.current
      ) {
        loggedRef.current = true;
        logDrawingSession(drawn).catch(() => {});
      }
      setRunning(false);
      setRemaining(SESSION_SECONDS);
      setSessionStarted(false);
    },
  };

  useEffect(() => {
    setMounted(true);
    // Dolny pasek zakładek (MobileTabBar) otwiera szufladkę zdarzeniem.
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_STUDIO_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_STUDIO_EVENT, onOpen);
  }, []);

  // Nawigacja zamyka szufladkę — inaczej zostaje otwarta nad nową stroną.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const hide =
    !user ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/register') ||
    pathname?.startsWith('/auth');

  if (hide) return null;

  return (
    <>
      {/* Desktop: stały panel po lewej od breakpointu xl (>=1280 px).
          Szerokość 16rem + `left-3` = 16.75rem, czyli mieści się w 18rem
          pasa rezerwowanego przez `xl:px-72` — symetria z `FriendsRail`.
          `bottom-3` — dolna krawędź zrównana z prawym panelem
          (`FriendsRail` ma identyczne `bottom-3`). */}
      <aside className="fixed bottom-3 left-3 top-[4.75rem] z-40 hidden w-64 flex-col overflow-hidden rounded-3xl border border-line bg-surface/85 backdrop-blur-xl xl:flex">
        <StudioPanel isAdmin={isAdmin} timer={timer} />
      </aside>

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
            {/* `safe-area-drawer` dokłada padding-top / padding-bottom od
                krawędzi bezpiecznej — bez tego nagłówek panelu wjeżdżałby
                pod notch, a dolna krawędź listy pod pasek gestów. */}
            <aside className="safe-area-drawer rail-in relative flex h-full w-full max-w-xs flex-col border-r border-line bg-canvas ink-shadow-lg">
              <StudioPanel
                isAdmin={isAdmin}
                timer={timer}
                onClose={() => setOpen(false)}
              />
              {/* Wylogowanie żyje tu, bo z paska górnego zniknęło na telefonie. */}
              {user && (
                <button
                  type="button"
                  onClick={signOut}
                  className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-3.5 text-sm text-ink-muted transition hover:text-ink"
                >
                  <LogOut size={15} strokeWidth={1.75} />
                  {t('a11y.logout')}
                </button>
              )}
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}
