export type ThemeMode = 'light' | 'dark';

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  mode: ThemeMode;
  primary: string;
  accent: string;
}

export interface ThemeTokens {
  canvas: string;
  surface: string;
  surface2: string;
  line: string;
  ink: string;
  inkMuted: string;
  primary: string;
  accent: string;
}

export const THEME_STORAGE_KEY = 'atelier-os:theme';
export const CUSTOM_STORAGE_KEY = 'atelier-os:custom-theme';
export const CUSTOM_TOKENS_KEY = 'atelier-os:custom-tokens';

export const DEFAULT_THEME_ID = 'atelier';
export const CUSTOM_THEME_ID = 'custom';

/*
 * Motyw „auto" (backlog #32): w dzień papier, wieczorem atrament. Noc to
 * istniejący „Midnight Ink" (atrament żelazowy + ochra) — dokładnie
 * „nocna kreślarnia z sepią", więc nie dublujemy prawie identycznej palety.
 * Granice godzin są tu jedynym źródłem prawdy (używa ich też `themeScript`).
 */
export const AUTO_THEME_ID = 'auto';
export const AUTO_DAY_THEME_ID = 'atelier';
export const AUTO_NIGHT_THEME_ID = 'midnight';
export const AUTO_DAY_START_HOUR = 6;
export const AUTO_NIGHT_START_HOUR = 20;

export function resolveAutoThemeId(hour: number): string {
  return hour >= AUTO_DAY_START_HOUR && hour < AUTO_NIGHT_START_HOUR
    ? AUTO_DAY_THEME_ID
    : AUTO_NIGHT_THEME_ID;
}

/*
 * Palety motywów — świadomie „malarskie", nie „systemowe".
 *
 * Założenia art-direction (do trzymania przy każdej przyszłej zmianie):
 *   • Akcent NIE jest analogiczny do koloru wiodącego. Jeśli jest — motyw
 *     zaczyna wyglądać jak domyślny preset Material/Chakra/Tailwind.
 *   • Żaden kolor nie jest „czysty" (100% saturacji). Wszystkie pigmenty
 *     są lekko zgaszone, jak farba rozrobiona na palecie — nie jakne
 *     `indigo-500` wprost z dokumentacji.
 *   • W dark modach unikamy par „granat + fiolet" (Linktree/Tailwind violet)
 *     — to najczęstsza sygnatura palet generowanych automatycznie.
 *   • W light modach unikamy `#ffffff` jako tła powierzchni — papier nie
 *     jest biały; używamy kości słoniowej (`#fbf8f1` niżej).
 */
export const THEMES: ThemePreset[] = [
  {
    id: 'atelier',
    name: 'Atelier',
    description: 'sepia i rdza na ciepłym papierze',
    mode: 'light',
    // Skóra oprawy + utleniona terakota. Wcześniejsza para (#8a6a3a / #c97a52)
    // była zbyt „google-ochrowa" — za czysta, za różowa w akcencie.
    primary: '#7d5a34',
    accent: '#b2603e',
  },
  {
    id: 'midnight',
    name: 'Midnight Ink',
    description: 'atrament żelazowy i sucha ochra',
    mode: 'dark',
    // Iron-gall ink (zimny, przygaszony granat) + kontrapunkt w ciepłej
    // ochrze. Wcześniejsza para (#5474b8 + #a78bfa) to najczęstsza paleta
    // „dark mode AI app" i trudno ją uratować — zmieniam OBIE osie.
    primary: '#405b7f',
    accent: '#cd8f58',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    description: 'washi, karmin i morela',
    mode: 'light',
    // Głębszy karmin różany + morelowy akcent (japońska ceramika) zamiast
    // dawnych landrynek (#b2596b / #e39ab3 — za dużo różu w różu).
    primary: '#a24c60',
    accent: '#d08a6e',
  },
  {
    id: 'neon',
    name: 'Neon',
    description: 'cyjan i żółć na czarnym szkle',
    mode: 'dark',
    // Styl Cyber: chłodny cyjan + sygnałowa żółć (kontrapunkt, nie sąsiad).
    primary: '#2bb8c9',
    accent: '#e3c13a',
  },
  {
    id: 'forest',
    name: 'Forest',
    description: 'mech, porost i kora',
    mode: 'dark',
    // Ciemny mech + wysuszony porost (#a5b56f). Wcześniejsza limonka
    // (#b8d987) świeciła jak highlighter i odcinała się od tła.
    primary: '#4d6a4a',
    accent: '#a5b56f',
  },
  {
    id: 'palette',
    name: 'Palette',
    description: 'przepalona sjena i karmin',
    mode: 'dark',
    // „Malarska paleta": złoto-brąz + wino. Wcześniejszy elektryczny fiolet
    // (#8b6bff) był najbardziej „wygenerowanym" kolorem w całym pliku.
    primary: '#c47a31',
    accent: '#a0416b',
  },
  {
    id: 'verdigris',
    name: 'Verdigris',
    description: 'patyna miedzi i rdza',
    mode: 'dark',
    // Patyna na dachówce (zimna zieleń, wyraźnie zgaszona) + rdza po drugiej
    // stronie koła barw. Para jest komplementarna, więc nie zlewa się w jedno
    // „zielone ciemno" — to najczęstszy błąd palet monochromatycznych.
    primary: '#3f6f63',
    accent: '#c07a45',
  },
  {
    id: 'inkwash',
    name: 'Ink Wash',
    description: 'tusz sumi na ryżowym papierze',
    mode: 'light',
    // Stalowy grafit tuszu (lekko błękitny, nigdy czarny) + persymona jako
    // jedyny ciepły akcent. Paper pozostaje kością słoniową z `resolveTokens`.
    primary: '#4a5560',
    accent: '#b5562f',
  },
  {
    id: 'oxblood',
    name: 'Oxblood',
    description: 'wino i stary łupek',
    mode: 'dark',
    // Okładka z tłoczonego wina + przygaszony łupek. Akcent jest CHŁODNY —
    // ciepły złoty zrobiłby z tego klasyczną „restauracyjną" parę czerwień
    // + złoto i całość wyglądałaby jak menu, nie jak pracownia.
    primary: '#6e2f38',
    accent: '#7d93ab',
  },
];

export interface CustomThemeStored {
  primary: string;
  accent: string;
  mode: ThemeMode;
}

// Domyślny własny motyw = nowa paleta Atelier — żeby wejście w „Custom"
// nie cofało użytkownika wizualnie o krok.
export const DEFAULT_CUSTOM_THEME: CustomThemeStored = {
  primary: '#7d5a34',
  accent: '#b2603e',
  mode: 'dark',
};

export function customToPreset(c: CustomThemeStored): ThemePreset {
  return {
    id: CUSTOM_THEME_ID,
    name: 'Własny',
    description: 'twoja własna paleta',
    mode: c.mode,
    primary: c.primary,
    accent: c.accent,
  };
}

export function loadCustomTheme(): CustomThemeStored {
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_THEME;
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.primary === 'string' &&
        typeof parsed.accent === 'string' &&
        (parsed.mode === 'light' || parsed.mode === 'dark')
      ) {
        return {
          primary: parsed.primary,
          accent: parsed.accent,
          mode: parsed.mode,
        };
      }
    }
  } catch {}
  return DEFAULT_CUSTOM_THEME;
}

export function saveCustomTheme(c: CustomThemeStored): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(c));
  const tokens = resolveTokens(customToPreset(c));
  localStorage.setItem(
    CUSTOM_TOKENS_KEY,
    JSON.stringify({ ...tokens, mode: c.mode })
  );
}

export function getTheme(id: string | null | undefined): ThemePreset {
  if (id === CUSTOM_THEME_ID) return customToPreset(loadCustomTheme());
  if (id === AUTO_THEME_ID) id = resolveAutoThemeId(new Date().getHours());
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const to = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

function mix(a: string, b: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex([
    r1 + (r2 - r1) * weightB,
    g1 + (g2 - g1) * weightB,
    b1 + (b2 - b1) * weightB,
  ]);
}

export function resolveTokens(theme: ThemePreset): ThemeTokens {
  const { primary, accent, mode } = theme;

  if (mode === 'dark') {
    // Bazowy `#0d0c0b` = ciepła czerń (nie `#0f172a`/`#09090b`). MUSI zostać
    // spójny z `themeColor` w layout.tsx i `theme_color` w manifeście —
    // zmiana tutaj bez tam = pasek statusu iOS/Chrome odetnie się od tła.
    const canvas = mix('#0d0c0b', primary, 0.07);
    const surface = mix(canvas, primary, 0.05);
    const surface2 = mix(canvas, primary, 0.12);
    const line = mix(canvas, '#f4f0e6', 0.13);
    const ink = mix('#f4f0e6', primary, 0.06);
    const inkMuted = mix(ink, canvas, 0.45);
    return { canvas, surface, surface2, line, ink, inkMuted, primary, accent };
  }

  // Light: baza `#f4efe5` = ciepły papier. Powierzchnia kart NIE jest czysto
  // biała (`#ffffff`) — to najsilniejszy sygnał „wyrenderowane w Figmie".
  // Kość słoniowa `#fbf8f1` czyta się jak karton, nie jak ekran.
  const canvas = mix('#f4efe5', primary, 0.05);
  const surface = mix('#fbf8f1', primary, 0.025);
  const surface2 = mix(canvas, primary, 0.1);
  const line = mix(canvas, '#15110d', 0.12);
  const ink = mix('#1a1512', primary, 0.1);
  const inkMuted = mix(ink, canvas, 0.5);
  return { canvas, surface, surface2, line, ink, inkMuted, primary, accent };
}

export const THEME_TOKENS: Record<string, ThemeTokens & { mode: ThemeMode }> =
  Object.fromEntries(
    THEMES.map((t) => [t.id, { ...resolveTokens(t), mode: t.mode }])
  );

export function applyTheme(theme: ThemePreset): void {
  const tokens = resolveTokens(theme);
  const root = document.documentElement;
  root.dataset.mode = theme.mode;
  root.style.setProperty('--c-canvas', tokens.canvas);
  root.style.setProperty('--c-surface', tokens.surface);
  root.style.setProperty('--c-surface-2', tokens.surface2);
  root.style.setProperty('--c-line', tokens.line);
  root.style.setProperty('--c-ink', tokens.ink);
  root.style.setProperty('--c-ink-muted', tokens.inkMuted);
  root.style.setProperty('--c-primary', tokens.primary);
  root.style.setProperty('--c-accent', tokens.accent);
}
