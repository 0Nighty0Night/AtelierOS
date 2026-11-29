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
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
  ThemePreset,
  applyTheme,
  getTheme,
} from '@/lib/themes';

interface ThemeContextValue {
  theme: ThemePreset;
  themes: ThemePreset[];
  setTheme: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeId] = useState<string>(DEFAULT_THEME_ID);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && THEMES.some((t) => t.id === stored)) {
      setThemeId(stored);
    }
  }, []);

  useEffect(() => {
    applyTheme(getTheme(themeId));
  }, [themeId]);

  const setTheme = useCallback((id: string) => {
    localStorage.setItem(THEME_STORAGE_KEY, id);
    setThemeId(id);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: getTheme(themeId),
      themes: THEMES,
      setTheme,
    }),
    [themeId, setTheme]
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
