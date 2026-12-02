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

export const THEMES: ThemePreset[] = [
  {
    id: 'atelier',
    name: 'Atelier',
    description: 'ochra i terakota na ciepłym papierze',
    mode: 'light',
    primary: '#8a6a3a',
    accent: '#c97a52',
  },
  {
    id: 'midnight',
    name: 'Midnight Ink',
    description: 'stalowy błękit i fiolet nocy',
    mode: 'dark',
    primary: '#5474b8',
    accent: '#a78bfa',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    description: 'pudrowy róż i jaśmin',
    mode: 'light',
    primary: '#b2596b',
    accent: '#e39ab3',
  },
  {
    id: 'forest',
    name: 'Forest',
    description: 'mech i jasna limonka',
    mode: 'dark',
    primary: '#597f57',
    accent: '#b8d987',
  },
  {
    id: 'palette',
    name: 'Palette',
    description: 'bursztyn i elektryczny fiolet',
    mode: 'dark',
    primary: '#c88a3e',
    accent: '#8b6bff',
  },
];

export interface CustomThemeStored {
  primary: string;
  accent: string;
  mode: ThemeMode;
}

export const DEFAULT_CUSTOM_THEME: CustomThemeStored = {
  primary: '#8a6a3a',
  accent: '#c97a52',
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
    const canvas = mix('#0d0c0b', primary, 0.07);
    const surface = mix(canvas, primary, 0.05);
    const surface2 = mix(canvas, primary, 0.12);
    const line = mix(canvas, '#f4f0e6', 0.13);
    const ink = mix('#f4f0e6', primary, 0.06);
    const inkMuted = mix(ink, canvas, 0.45);
    return { canvas, surface, surface2, line, ink, inkMuted, primary, accent };
  }

  const canvas = mix('#f4efe5', primary, 0.05);
  const surface = mix('#ffffff', primary, 0.02);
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
