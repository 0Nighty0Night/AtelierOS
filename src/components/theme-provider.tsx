'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  CUSTOM_THEME_ID,
  CustomThemeStored,
  DEFAULT_CUSTOM_THEME,
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
  ThemePreset,
  applyTheme,
  customToPreset,
  loadCustomTheme,
  saveCustomTheme,
} from '@/lib/themes';

interface ThemeContextValue {
  theme: ThemePreset;
  themes: ThemePreset[];
  custom: CustomThemeStored;
  setTheme: (id: string) => void;
  updateCustom: (partial: Partial<CustomThemeStored>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeId] = useState<string>(DEFAULT_THEME_ID);
  const [custom, setCustom] = useState<CustomThemeStored>(DEFAULT_CUSTOM_THEME);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored) setThemeId(stored);
    setCustom(loadCustomTheme());
  }, []);

  const theme = useMemo<ThemePreset>(() => {
    if (themeId === CUSTOM_THEME_ID) return customToPreset(custom);
    return THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  }, [themeId, custom]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((id: string) => {
    localStorage.setItem(THEME_STORAGE_KEY, id);
    setThemeId(id);
  }, []);

  const updateCustom = useCallback((partial: Partial<CustomThemeStored>) => {
    setCustom((prev) => {
      const next = { ...prev, ...partial };
      saveCustomTheme(next);
      return next;
    });
    localStorage.setItem(THEME_STORAGE_KEY, CUSTOM_THEME_ID);
    setThemeId(CUSTOM_THEME_ID);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themes: THEMES,
      custom,
      setTheme,
      updateCustom,
    }),
    [theme, custom, setTheme, updateCustom]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
