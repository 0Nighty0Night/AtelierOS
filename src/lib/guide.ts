/**
 * Samouczek (/guide): osobna lista dla Mentora i Community. Treść trzymamy
 * tu, nie w słownikach — to długie teksty, a nie etykiety UI.
 */
import type { WorkspaceMode } from '@/lib/workspace';

export type GuideLang = 'pl' | 'en';

export interface GuideEntry {
  href: string;
  title: Record<GuideLang, string>;
  body: Record<GuideLang, string>;
}

const e = (
  href: string,
  pl: [string, string],
  en: [string, string]
): GuideEntry => ({
  href,
  title: { pl: pl[0], en: en[0] },
  body: { pl: pl[1], en: en[1] },
});

// Moduły wspólne dla obu wariantów.
const PRACTICE = e(
  '/practice',
  ['Praktyka', 'Dziennik rysowania: wpisz datę, minuty, ćwiczone umiejętności i nastrój, a w razie potrzeby dołącz zdjęcie szkicu. Zdjęcie widać tylko Tobie.'],
  ['Practice', 'Your drawing log: add the date, minutes, skills you trained and your mood, and optionally attach a photo of the sketch. Only you can see it.']
);
const CHALLENGES = e(
  '/challenges',
  ['Wyzwania', 'Wyzwania 30-dniowe. Wybierz jedno, odhaczaj kolejne dni i pilnuj serii.'],
  ['Challenges', '30-day challenges. Pick one, tick off each day and keep your streak.']
);
const REFERENCES = e(
  '/references',
  ['Referencje', 'Prywatne tablice inspiracji. Załóż tablicę i przypinaj obrazy: wklej link albo wgraj zdjęcie z telefonu, dodaj notatkę i źródło.'],
  ['References', 'Private mood boards. Create a board and pin images: paste a link or upload a photo from your phone, add a note and a source.']
);
const SETTINGS_MENTOR = e(
  '/settings',
  ['Ustawienia', 'Język, motyw kolorystyczny, hasło oraz klucz Gemini — bez niego mentor AI nie odpowie. Klucz zapisuje się szyfrowany i nigdy nie wraca do przeglądarki.'],
  ['Settings', 'Language, colour theme, password and your Gemini key — the AI mentor cannot answer without it. The key is stored encrypted and never returned to the browser.']
);
const SETTINGS_COMMUNITY = e(
  '/settings',
  ['Ustawienia', 'Język, motyw kolorystyczny i hasło. W Community nie ma żadnych funkcji AI, więc nie ma też kluczy ani modeli.'],
  ['Settings', 'Language, colour theme and password. Community has no AI features at all, so there are no keys or models.']
);
const CARD = (extraPl: string, extraEn: string) =>
  e(
    '/artist-card',
    ['Karta', `Kolekcjonerska karta Twojego profilu do pobrania jako PNG (1080×1350) — ranga, sześć pasków, radar. ${extraPl}`],
    ['Card', `A collectible card of your profile, downloadable as PNG (1080×1350) — rank, six bars, radar. ${extraEn}`]
  );

export const GUIDE: Record<
  WorkspaceMode,
  { intro: Record<GuideLang, string>; entries: GuideEntry[] }
> = {
  mentor: {
    intro: {
      pl: 'Atelier Mentor: rysujesz, a mentor AI ocenia Twoje prace i uczy Cię krok po kroku. Poniżej zobaczysz, co jest gdzie. Pozycje odpowiadają zakładkom z menu.',
      en: 'Atelier Mentor: you draw and an AI mentor reviews your work and teaches you step by step. Below is what lives where. Entries match the tabs in the menu.',
    },
    entries: [
      e(
        '/stats',
        ['Statystyki', 'Twój pulpit: sześć pasków umiejętności (anatomia, poza, linia, kolor, światło, detal), ranga, seria dni i skróty do reszty. Paski aktualizuje mentor po ocenie pracy.'],
        ['Stats', 'Your dashboard: six skill bars (anatomy, pose, line, colour, light, detail), rank, daily streak and shortcuts. The mentor updates the bars after reviewing a work.']
      ),
      e(
        '/community',
        ['Społeczność', 'Wspólny feed. Dodajesz post ze zdjęciem, inni dają serduszko, pieczątki (✦ ❦ ✍) i komentarze. Możesz poprosić mentora o recenzję własnego posta. Na górze są prace „Wybrane”. W menu ⋯ przy poście pobierzesz kartę pracy PNG. Prace Community możesz też oceniać w skali 1–10.'],
        ['Community', 'The shared feed. Post a photo; others leave hearts, stamps (✦ ❦ ✍) and comments. You can ask the mentor to review your own post. “Featured” works sit on top. The ⋯ menu on a post downloads a work card PNG. You can also rate Community works 1–10.']
      ),
      e(
        '/chat',
        ['Czat z mentorem', 'Tu rozmawiasz z mentorem AI: poproś o zadanie na dziś, wyślij pracę do oceny (załącznik ze zdjęciem; „Przygotuj zdjęcie” pozwala obrócić i przyciąć kadr) albo zapytaj o technikę. Wymaga klucza Gemini z Ustawień.'],
        ['Mentor chat', 'Talk to the AI mentor: ask for today’s task, send a work for review (photo attachment; “Prepare photo” lets you rotate and crop) or ask about technique. Needs the Gemini key from Settings.']
      ),
      e(
        '/gallery',
        ['Galeria', 'Twoje prace w jednym miejscu, razem z ocenami mentora. Możesz zmienić nazwę pracy lub usunąć ją.'],
        ['Gallery', 'All your works in one place, with the mentor’s ratings. You can rename or delete a work.']
      ),
      e(
        '/profile',
        ['Profil', 'Twój publiczny wizerunek: awatar, motto, lokacja, używane media i motyw. To widzą inni na stronie /u/….'],
        ['Profile', 'Your public face: avatar, tagline, location, media you use and theme. Others see it on your /u/… page.']
      ),
      CARD('Wersja Mentor liczy paski z ocen mentora.', 'The Mentor edition takes bars from the mentor’s ratings.'),
      PRACTICE,
      CHALLENGES,
      REFERENCES,
      SETTINGS_MENTOR,
    ],
  },
  community: {
    intro: {
      pl: 'Atelier Community: bez AI, każda ocena pochodzi od człowieka. Wystawiasz prace i oceniasz cudze. Poniżej zobaczysz, co jest gdzie. Pozycje odpowiadają zakładkom z menu.',
      en: 'Atelier Community: no AI, every rating comes from a person. You share works and rate others’. Below is what lives where. Entries match the tabs in the menu.',
    },
    entries: [
      e(
        '/stats',
        ['Statystyki', 'Twój pulpit: sześć pasków i radar liczone ze średnich ocen od ludzi (skala 1–10 pomnożona przez 10), średnia z ostatniego tygodnia, Twoje prace i skróty. Przyciski u góry: „Zgłoś pracę”, „Krytyka”, „Karta”.'],
        ['Stats', 'Your dashboard: six bars and a radar built from average ratings given by people (1–10 scale ×10), last week’s average, your works and shortcuts. Buttons on top: “Share a work”, “Critique”, “Card”.']
      ),
      e(
        '/community',
        ['Społeczność', 'Wspólny feed. Praca zgłoszona do krytyki pojawia się tu jako zwykły post: serduszko, pieczątki (✦ ❦ ✍), komentarze i link „Oceń tę pracę”. Na górze są prace „Wybrane”.'],
        ['Community', 'The shared feed. A work submitted for critique appears here as a normal post: heart, stamps (✦ ❦ ✍), comments and a “Rate this work” link. “Featured” works sit on top.']
      ),
      e(
        '/critique',
        ['Krytyka', 'Siatka prac do oceny; kafelek otwiera post. Ocena to sześć suwaków 1–10 plus „mocne strony” i „do przemyślenia”. „Zgłoś pracę” wystawia Twoją; możesz oznaczyć ją jako „tylko do obejrzenia”. Ranking tygodnia pokazuje najlepiej ocenione.'],
        ['Critique', 'A grid of works to rate; a tile opens the post. A rating is six 1–10 sliders plus “strengths” and “to reconsider”. “Share a work” submits yours; you can mark it “view only”. The weekly ranking shows the best rated.']
      ),
      e(
        '/gallery',
        ['Galeria', 'Twoje prace w jednym miejscu. Możesz zmienić nazwę pracy lub usunąć ją.'],
        ['Gallery', 'All your works in one place. You can rename or delete a work.']
      ),
      e(
        '/profile',
        ['Profil', 'Twój publiczny wizerunek: awatar, motto, lokacja, media i motyw. Widać na nim pieczątkę wariantu Community i Twoje posty.'],
        ['Profile', 'Your public face: avatar, tagline, location, media and theme. It shows the Community stamp and your posts.']
      ),
      CARD('Z pieczątką „Atelier OS Community” — dowodem, że ocena pochodzi od ludzi, nie od AI.', 'It carries the “Atelier OS Community” stamp — proof the rating comes from people, not AI.'),
      PRACTICE,
      CHALLENGES,
      REFERENCES,
      SETTINGS_COMMUNITY,
    ],
  },
};
