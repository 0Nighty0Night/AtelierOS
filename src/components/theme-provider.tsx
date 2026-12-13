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
  AUTO_THEME_ID,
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
  resolveAutoThemeId,
  saveCustomTheme,
} from '@/lib/themes';
import { useSession } from '@/components/session-provider';
import { createClient } from '@/lib/supabase/client';

interface ThemeContextValue {
  /** Motyw faktycznie nałożony na stronę (dla „auto" — dzienny albo nocny). */
  theme: ThemePreset;
  /** To, co wybrał użytkownik: id presetu, `custom` albo `auto`. */
  themeId: string;
  themes: ThemePreset[];
  custom: CustomThemeStored;
  setTheme: (id: string) => void;
  updateCustom: (partial: Partial<CustomThemeStored>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [themeId, setThemeId] = useState<string>(DEFAULT_THEME_ID);
  const [custom, setCustom] = useState<CustomThemeStored>(DEFAULT_CUSTOM_THEME);
  // Pora dnia dla motywu „auto”; odświeżana co minutę, żeby o 6:00 i 20:00
  // motyw zmienił się bez przeładowania strony.
  const [autoThemeId, setAutoThemeId] = useState(() =>
    resolveAutoThemeId(new Date().getHours())
  );

  useEffect(() => {
    if (themeId !== AUTO_THEME_ID) return;
    const tick = () => setAutoThemeId(resolveAutoThemeId(new Date().getHours()));
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [themeId]);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored) setThemeId(stored);
    setCustom(loadCustomTheme());
  }, []);

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    supabase
      .from('profiles')
      .select('theme_id, custom_theme')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        if (data.theme_id) {
          localStorage.setItem(THEME_STORAGE_KEY, data.theme_id);
          setThemeId(data.theme_id);
        }
        if (data.custom_theme) {
          const ct = data.custom_theme as CustomThemeStored;
          saveCustomTheme(ct);
          setCustom(ct);
        }
      });
  }, [user?.id]);

  const theme = useMemo<ThemePreset>(() => {
    if (themeId === CUSTOM_THEME_ID) return customToPreset(custom);
    const id = themeId === AUTO_THEME_ID ? autoThemeId : themeId;
    return THEMES.find((t) => t.id === id) ?? THEMES[0];
  }, [themeId, custom, autoThemeId]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const persist = useCallback(
    (patch: { theme_id?: string; custom_theme?: CustomThemeStored }) => {
      if (!user) return;
      const supabase = createClient();
      supabase
        .from('profiles')
        .upsert({ id: user.id, ...patch }, { onConflict: 'id' })
        .select('id')
        .then(() => {});
    },
    [user?.id]
  );

  const setTheme = useCallback(
    (id: string) => {
      localStorage.setItem(THEME_STORAGE_KEY, id);
      setThemeId(id);
      persist({ theme_id: id });
    },
    [persist]
  );

  const updateCustom = useCallback(
    (partial: Partial<CustomThemeStored>) => {
      setCustom((prev) => {
        const next = { ...prev, ...partial };
        saveCustomTheme(next);
        persist({ theme_id: CUSTOM_THEME_ID, custom_theme: next });
        return next;
      });
      localStorage.setItem(THEME_STORAGE_KEY, CUSTOM_THEME_ID);
      setThemeId(CUSTOM_THEME_ID);
    },
    [persist]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, themeId, themes: THEMES, custom, setTheme, updateCustom }),
    [theme, themeId, custom, setTheme, updateCustom]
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
