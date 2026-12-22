import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Zen_Maru_Gothic, Cormorant_Garamond, Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import './ui-styles.css';
import { Nav } from '@/components/nav';
import { RailSpace } from '@/components/rail-space';
import { StudioRail } from '@/components/studio-rail';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { NavProgress } from '@/components/nav-progress';
import { ScrollTop } from '@/components/scroll-top';
import { OfflineBanner } from '@/components/offline-banner';
import { PencilCursor } from '@/components/pencil-cursor';
import { ThemeProvider } from '@/components/theme-provider';
import { StatusProvider } from '@/components/status-provider';
import { SessionProvider } from '@/components/session-provider';
import { AuthGate } from '@/components/auth-gate';
import { RegisterServiceWorker } from '@/components/register-service-worker';
import { PwaPrompts } from '@/components/pwa-prompts';
import { AnnouncementBar } from '@/components/announcement-bar';
import { ModerationNotices } from '@/components/legal/moderation-notices';
import { SeasonStamp } from '@/components/atoms/season-stamp';
import { AiFreeNote } from '@/components/community/ai-free-note';
import { I18nProvider } from '@/lib/i18n/context';
import { getServerLanguage } from '@/lib/i18n/server';
import { cookies, headers } from 'next/headers';
import { LANGUAGE_COOKIE_NAME } from '@/lib/i18n/types';
import {
  AUTO_DAY_START_HOUR,
  AUTO_DAY_THEME_ID,
  AUTO_NIGHT_START_HOUR,
  AUTO_NIGHT_THEME_ID,
  AUTO_THEME_ID,
  CUSTOM_THEME_ID,
  CUSTOM_TOKENS_KEY,
  DEFAULT_THEME_ID,
  THEME_STORAGE_KEY,
  THEME_TOKENS,
} from '@/lib/themes';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});
const spaceGrotesk = Space_Grotesk({ variable: '--font-space', subsets: ['latin', 'latin-ext'] });
const zenMaru = Zen_Maru_Gothic({
  variable: '--font-zen',
  subsets: ['latin'],
  weight: ['400', '500', '700'],
});
const cormorant = Cormorant_Garamond({
  variable: '--font-cormorant',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
});

// Kopia Cormorant pod inną zmienną: style interfejsu podmieniają --font-cormorant,
// a karta artysty w stylu Atelier musi zostać serifowa niezależnie od stylu strony.
const cormorantCard = Cormorant_Garamond({
  variable: '--font-cormorant-card',
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
});

const themeScript = `(function(){try{var u=localStorage.getItem('atelier-ui-style');if(u==='cyber'||u==='japan')document.documentElement.dataset.style=u;}catch(e){}try{var T=${JSON.stringify(
  THEME_TOKENS
)};var s=localStorage.getItem('${THEME_STORAGE_KEY}');if(s==='${AUTO_THEME_ID}'){var h=new Date().getHours();s=(h>=${AUTO_DAY_START_HOUR}&&h<${AUTO_NIGHT_START_HOUR})?'${AUTO_DAY_THEME_ID}':'${AUTO_NIGHT_THEME_ID}';}var t=null;if(s==='${CUSTOM_THEME_ID}'){try{var snap=localStorage.getItem('${CUSTOM_TOKENS_KEY}');if(snap)t=JSON.parse(snap);}catch(e){}}if(!t)t=T[s]||T['${DEFAULT_THEME_ID}'];if(!t)return;var r=document.documentElement;r.dataset.mode=t.mode;r.style.setProperty('--c-canvas',t.canvas);r.style.setProperty('--c-surface',t.surface);r.style.setProperty('--c-surface-2',t.surface2);r.style.setProperty('--c-line',t.line);r.style.setProperty('--c-ink',t.ink);r.style.setProperty('--c-ink-muted',t.inkMuted);r.style.setProperty('--c-primary',t.primary);r.style.setProperty('--c-accent',t.accent);}catch(e){}})();`;

/**
 * Bazowy URL aplikacji — potrzebny, żeby OG/Twitter mogły rozwiązać
 * relatywne adresy obrazków (m.in. /opengraph-image). Kolejność:
 *   1. NEXT_PUBLIC_APP_URL — ustaw w produkcji.
 *   2. VERCEL_URL — wbudowane w Vercel.
 *   3. localhost — fallback dev.
 */
function resolveBaseUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_APP_URL;
  if (explicit) {
    try {
      return new URL(explicit);
    } catch {
      // ignorujemy — lecimy dalej
    }
  }
  if (process.env.VERCEL_URL) {
    return new URL(`https://${process.env.VERCEL_URL}`);
  }
  return new URL('http://localhost:3000');
}

/**
 * `themeColor` musi siedzieć w `viewport`, nie w `metadata` (Next 15+).
 * Kolory dopasowane do jasnego/ciemnego wariantu motywu — pasek adresu
 * w Chrome na Androidzie i pasek statusu w standalone na iOS.
 *
 * Ciemny wariant = `--c-canvas` z globals.css (#0d0c0b) — musi być
 * identyczny z `theme_color` w manifeście PWA, inaczej pasek statusu
 * w zainstalowanej apce odcina się od tła.
 *
 * `viewportFit: 'cover'` to warunek konieczny, żeby `env(safe-area-inset-*)`
 * w ogóle zwracało niezerowe wartości na iOS.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f3ee' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0c0b' },
  ],
};

// Dane strukturalne: nazwa witryny i aplikacja — pomagają Google pokazać markę, nie goły adres.
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': 'https://atelieros.dev/#site',
      url: 'https://atelieros.dev/',
      name: 'Atelier OS',
      alternateName: ['AtelierOS'],
      inLanguage: ['pl', 'en'],
    },
    {
      '@type': 'WebApplication',
      name: 'Atelier OS',
      url: 'https://atelieros.dev/',
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web, iOS, Android (PWA)',
      description:
        'Drawing practice journal, a daily prompt with a timer, peer critique and a public wall of works.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
    },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();
  const isPl = language === 'pl';

  // Robot wyszukiwarki nie ma ciasteczka języka — dostaje wersję dwujęzyczną (PL + EN).
  const hasCookie = (await cookies()).has(LANGUAGE_COOKIE_NAME);
  const title = !hasCookie
    ? 'Atelier OS — drawing practice journal & artist community'
    : isPl
      ? 'Atelier OS — dziennik rysowania i społeczność artystów'
      : 'Atelier OS — drawing practice journal & artist community';
  const description = !hasCookie
    ? 'A daily drawing prompt with a timer, a practice journal with streaks, peer critique and a public wall of works — no filters, no AI in the community. Po polsku: dziennik rysowania i społeczność artystów.'
    : isPl
      ? 'Codzienny rysunek dnia z timerem, dziennik praktyki z serią dni, krytyka od innych artystów i Ściana prac — bez filtrów, bez AI w społeczności.'
      : 'A daily drawing prompt with a timer, a practice journal with streaks, peer critique and a public wall of works — no filters, no AI in the community.';

  return {
    metadataBase: resolveBaseUrl(),
    title: { default: title, template: '%s' },
    description,
    keywords: ['drawing practice', 'daily drawing prompt', 'drawing journal', 'artist community', 'art critique', 'rysowanie', 'rysunek dnia', 'dziennik rysowania'],
    applicationName: 'Atelier OS',
    // Manifest PWA jako STATYCZNY plik z `public/manifest-app.json`.
    //
    // Dlaczego nie route handler: parser manifestu Chrome'a wielokrotnie
    // odrzucał odpowiedź z route handlera błędem „Line: 1, column: 1,
    // Syntax error”, mimo że JS `fetch()` dostawał poprawny JSON bajt po
    // bajcie (hex 7b 22 6e 61 6d 65 = `{"name`). To wskazuje na warstwę
    // pośrednią (Next.js handler / Vercel edge / duplikat nagłówka
    // Content-Type z `next.config.ts`) — statyczny plik z `public/` omija
    // całe to pośrednictwo, hosting serwuje go natywnie z CDN.
    //
    // Nowa nazwa (`manifest-app.json`, nie `.webmanifest`) bo Chrome
    // keyuje błędy parsowania manifestu po URL — potrzebny świeży klucz.
    manifest: '/manifest-app.json',
    // iOS nie czyta manifestu przy „Dodaj do ekranu początkowego”,
    // więc potrzebuje własnych meta tagów.
    appleWebApp: {
      capable: true,
      title: 'Atelier OS',
      statusBarStyle: 'default',
    },
    icons: {
      icon: [
        { url: '/icon.png', sizes: '192x192', type: 'image/png' },
      ],
      apple: [{ url: '/icons/atelier-apple-180.png', sizes: '180x180', type: 'image/png' }],
    },
    formatDetection: { telephone: false, email: false, address: false },
    openGraph: {
      type: 'website',
      siteName: 'Atelier OS',
      title,
      description,
      locale: isPl ? 'pl_PL' : 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
    alternates: {
      canonical: '/',
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const language = await getServerLanguage();
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  // Supabase session cookie, possibly split into parts. Only a layout hint, never an access check.
  const signedIn = (await cookies()).getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));

  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} ${cormorantCard.variable} ${spaceGrotesk.variable} ${zenMaru.variable} min-h-screen`}
      >
        {/*
          Grid ryso­wania — bardzo subtelna kratka 48×48 px w tle, maskowana
          radialnie (widoczna w centrum, gaśnie ku krawędziom). Warstwa
          `-z-20`, czyli ZA radial-gradientem z palety (`-z-10`) i za całą
          treścią. Celowo `opacity: 0.05` — to nie dekoracja, którą widać,
          tylko „papier w kratkę" pod spodem, który wypełnia puste pola.

          Uwaga o `mask-image`: Safari wciąż wymaga prefiksu `-webkit-`, a
          React nie robi z tego automatu — dlatego obie właściwości muszą
          być inline, w `style`.
        */}
        <div
          aria-hidden
          data-bg="grid"
          className="pointer-events-none fixed inset-0 -z-20 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(var(--c-line) 1px, transparent 1px), linear-gradient(90deg, var(--c-line) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            backgroundPosition: '-1px -1px',
            maskImage:
              'radial-gradient(ellipse 80% 60% at center, black 30%, transparent 80%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 60% at center, black 30%, transparent 80%)',
          }}
        />
        <div
          aria-hidden
          data-bg="blotch"
          className="pointer-events-none fixed inset-0 -z-10 opacity-[0.22]"
          style={{
            background:
              'radial-gradient(1000px 600px at 90% -10%, var(--c-primary), transparent 60%), radial-gradient(800px 500px at -10% 110%, var(--c-accent), transparent 55%)',
          }}
        />
        <I18nProvider initialLanguage={language}>
          <SessionProvider>
            <ThemeProvider>
              <PencilCursor />
              <OfflineBanner />
              <NavProgress />
              <ScrollTop />
              <StatusProvider>
                {/*
                  `StatusDim` (przygaszenie UI gdy mentor jest w standby /
                  offline) zostało celowo USUNIĘTE z drzewa. Powód: na
                  jasnych motywach renderowało się jako widoczny prostokąt
                  odcinający się od tła. Komponent nadal istnieje w repo
                  (src/components/status-dim.tsx) — jeśli kiedyś wróci
                  potrzeba przygaszania, wystarczy przywrócić tu
                  `<StatusDim />` i import.
                */}
                <Nav signedIn={signedIn} />
                {/*
                  Lewy panel „Pracownia" — GŁÓWNE centrum nawigacji w aplikacji
                  (dolny dok `<nav>` został usunięty). Desktop: stały pasek
                  w lewym pasie rezerwacji, mobile: FAB + szufladka z lewej.
                  Lustrzane odbicie `FriendsRail` (który montuje się w środku
                  `<Nav />`). Panel jest `fixed`, więc kolejność w drzewie nie
                  wpływa na layout treści.
                */}
                <StudioRail />
                <MobileTabBar />
                {/* WYŚRODKOWANIE UI
                    ─────────────────
                    `FriendsRail` (prawy panel znajomych) i `StudioRail`
                    (lewy panel pracowni — główna nawigacja) są `fixed`
                    i od breakpointu `xl` zajmują po ok. 16rem przy
                    krawędziach. Rezerwujemy ten pas SYMETRYCZNIE
                    (`xl:px-72` = 18rem), żeby `mx-auto` centrował treść
                    względem OSI VIEWPORTU, a nie względem obszaru
                    „viewport − panele boczne".

                    Oba panele mają `left-3`/`right-3` + `w-64`, czyli
                    0.75rem + 16rem = 16.75rem — mieszczą się w 18rem pasa
                    z zapasem 1.25rem, więc `xl:px-72` NIE wymaga zmiany
                    przy dodawaniu / odejmowaniu paneli. Symetria zostaje
                    zachowana.

                    Rezerwację robi `RailSpace` (gość nie ma paneli, więc jej nie ma) na:
                      • <main>             — tutaj,
                      • górnym <header>    — patrz components/nav.tsx.
                    To DWIE warstwy — dolne `<nav>` zostało zlikwidowane,
                    więc trzeci punkt rezerwacji (dawniej w components/
                    nav.tsx na dolnym pasku) już nie istnieje. Dzięki temu
                    obie warstwy mają jedną wspólną oś z treścią. */}
                <RailSpace signedIn={signedIn}>
                  {/*
                    `safe-area-main` (globals.css) zastępuje dawne
                    `pt-20 pb-32 px-4 sm:px-6` — liczy te same odległości,
                    ale od krawędzi BEZPIECZNEJ, a nie od krawędzi viewportu.
                    Nie dokładaj tu `pt-*`/`pb-*`/`px-*` — klasa jest jedynym
                    właścicielem paddingu (patrz komentarz w globals.css).

                    `<SeasonStamp />` siedzi WEWNĄTRZ `<main>`, po treści —
                    dzięki temu ląduje między końcem strony a paddingiem
                    dolnym z `safe-area-main` (obecnie `4rem`), więc nie
                    chowa się pod FAB-y w lewym / prawym dolnym rogu.
                    Numer-only i `aria-hidden`, więc nie wymaga kluczy i18n.
                  */}
                  <main className="safe-area-main mx-auto w-full max-w-5xl">
                    <AnnouncementBar />
                    <ModerationNotices />
                    <AuthGate>{children}</AuthGate>
                    <SeasonStamp />
                    <AiFreeNote />
                  </main>
                </RailSpace>
              </StatusProvider>
            </ThemeProvider>
            {/* Po zalogowaniu: zachęta do instalacji PWA, w PWA: prośba o powiadomienia. */}
            <PwaPrompts />
          </SessionProvider>
        </I18nProvider>
        {/* Rejestracja service workera + diagnostyka `[pwa]` w konsoli. */}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
