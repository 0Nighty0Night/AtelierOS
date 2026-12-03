import type { Metadata } from 'next';
import { Cormorant_Garamond, Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Nav } from '@/components/nav';
import { ThemeProvider } from '@/components/theme-provider';
import { StatusProvider } from '@/components/status-provider';
import { StatusDim } from '@/components/status-dim';
import { SessionProvider } from '@/components/session-provider';
import { AuthGate } from '@/components/auth-gate';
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

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();
  const isPl = language === 'pl';

  const title = 'Atelier OS';
  const description = isPl
    ? 'Twoje centrum rozwoju artystycznego — mentor AI, dziennik praktyki i galeria prac.'
    : 'Your artistic development hub — AI mentor, practice journal and gallery.';

  return {
    metadataBase: resolveBaseUrl(),
    title,
    description,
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
                <StatusDim />
                <Nav />
                {/* WYŚRODKOWANIE UI
                    ─────────────────
                    `FriendsRail` (prawy panel znajomych) jest `fixed` i od
                    breakpointu `xl` zajmuje ok. 16rem szerokości przy prawej
                    krawędzi. Rezerwujemy ten pas SYMETRYCZNIE (`xl:px-64`),
                    żeby `mx-auto` centrował treść względem OSI VIEWPORTU,
                    a nie względem obszaru „viewport − dock".

                    Wcześniej było tu `xl:pr-64` (rezerwacja tylko z prawej)
                    i właśnie dlatego środkowa zawartość zakładek była
                    wizualnie przesunięta o ~128 px w lewo, mimo że header
                    i dolny pasek były już wyśrodkowane.

                    Identyczna rezerwacja (`xl:px-64`) musi siedzieć na:
                      • <main>             — tutaj,
                      • górnym <header>    — patrz components/nav.tsx,
                      • dolnym <nav>       — patrz components/nav.tsx.
                    Dzięki temu wszystkie trzy warstwy mają jedną wspólną oś.
                    Panel znajomych (12 px offsetu + 240 px szerokości =
                    252 px) nadal mieści się w prawym pasie 256 px, więc
                    nie nachodzi na treść. */}
                <div className="w-full xl:px-64">
                  <main className="mx-auto w-full max-w-5xl px-4 pb-32 pt-20 sm:px-6">
                    <AuthGate>{children}</AuthGate>
                  </main>
                </div>
              </StatusProvider>
            </ThemeProvider>
          </SessionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
