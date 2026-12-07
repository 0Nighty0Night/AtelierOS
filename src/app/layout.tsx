import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Nav } from '@/components/nav';
import { ThemeProvider } from '@/components/theme-provider';
import { StatusProvider } from '@/components/status-provider';
import { SessionProvider } from '@/components/session-provider';
import { AuthGate } from '@/components/auth-gate';
import { RegisterServiceWorker } from '@/components/register-service-worker';
import { PwaInstallButton } from '@/components/pwa-install-button';
import { I18nProvider } from '@/lib/i18n/context';
import { getServerLanguage } from '@/lib/i18n/server';
import {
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
const cormorant = Cormorant_Garamond({
  variable: '--font-cormorant',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
});

const themeScript = `(function(){try{var T=${JSON.stringify(
  THEME_TOKENS
)};var s=localStorage.getItem('${THEME_STORAGE_KEY}');var t=null;if(s==='${CUSTOM_THEME_ID}'){try{var snap=localStorage.getItem('${CUSTOM_TOKENS_KEY}');if(snap)t=JSON.parse(snap);}catch(e){}}if(!t)t=T[s]||T['${DEFAULT_THEME_ID}'];if(!t)return;var r=document.documentElement;r.dataset.mode=t.mode;r.style.setProperty('--c-canvas',t.canvas);r.style.setProperty('--c-surface',t.surface);r.style.setProperty('--c-surface-2',t.surface2);r.style.setProperty('--c-line',t.line);r.style.setProperty('--c-ink',t.ink);r.style.setProperty('--c-ink-muted',t.inkMuted);r.style.setProperty('--c-primary',t.primary);r.style.setProperty('--c-accent',t.accent);}catch(e){}})();`;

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

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();
  const isPl = language === 'pl';

  const title = 'Atelier OS';
  const description = isPl
    ? 'Twoje centrum rozwoju artystycznego - mentor AI, dziennik praktyki i galeria prac.'
    : 'Your artistic development hub - AI mentor, practice journal and gallery.';

  return {
    metadataBase: resolveBaseUrl(),
    title,
    description,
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
        { url: '/icons/png/192', sizes: '192x192', type: 'image/png' },
        { url: '/icons/png/512', sizes: '512x512', type: 'image/png' },
        { url: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      ],
      apple: [{ url: '/icons/png/192', sizes: '192x192', type: 'image/png' }],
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

  return (
    <html lang={language} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} min-h-screen`}
      >
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 opacity-[0.22]"
          style={{
            background:
              'radial-gradient(1000px 600px at 90% -10%, var(--c-primary), transparent 60%), radial-gradient(800px 500px at -10% 110%, var(--c-accent), transparent 55%)',
          }}
        />
        <I18nProvider initialLanguage={language}>
          <SessionProvider>
            <ThemeProvider>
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
                <Nav />
                {/* WYŚRODKOWANIE UI
                    ─────────────────
                    `FriendsRail` (prawy panel znajomych) jest `fixed` i od
                    breakpointu `xl` zajmuje ok. 16rem szerokości przy prawej
                    krawędzi. Rezerwujemy ten pas SYMETRYCZNIE (`xl:px-64`),
                    żeby `mx-auto` centrował treść względem OSI VIEWPORTU,
                    a nie względem obszaru „viewport − dock".

                    Identyczna rezerwacja (`xl:px-64`) musi siedzieć na:
                      • <main>             — tutaj,
                      • górnym <header>    — patrz components/nav.tsx,
                      • dolnym <nav>       — patrz components/nav.tsx.
                    Dzięki temu wszystkie trzy warstwy mają jedną wspólną oś. */}
                <div className="w-full xl:px-64">
                  {/*
                    `safe-area-main` (globals.css) zastępuje dawne
                    `pt-20 pb-32 px-4 sm:px-6` — liczy te same odległości,
                    ale od krawędzi BEZPIECZNEJ, a nie od krawędzi viewportu.
                    Nie dokładaj tu `pt-*`/`pb-*`/`px-*` — klasa jest jedynym
                    właścicielem paddingu (patrz komentarz w globals.css).
                  */}
                  <main className="safe-area-main mx-auto w-full max-w-5xl">
                    <AuthGate>{children}</AuthGate>
                  </main>
                </div>
              </StatusProvider>
            </ThemeProvider>
          </SessionProvider>
        </I18nProvider>
        {/* Widoczny przycisk „Zainstaluj aplikację” (tylko gdy prompt dostępny). */}
        <PwaInstallButton />
        {/* Rejestracja service workera + diagnostyka `[pwa]` w konsoli. */}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
