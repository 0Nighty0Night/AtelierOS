'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArtistCardPanel } from '@/components/artist-card';
import {
  buildArtistCardData,
  type ArtistCardProfileRow,
} from '@/lib/artist-card-data';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { translate, type TranslationKey } from '@/lib/i18n';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_COOKIE_NAME,
  LANGUAGE_STORAGE_KEY,
  isLanguage,
  type Language,
} from '@/lib/i18n/types';
import { createClient } from '@/lib/supabase/client';

/**
 * Kolumny, które karta faktycznie czyta (migracje 0001 + 0010).
 * Trzymane w jednym miejscu, żeby zapytanie i typ wiersza się nie rozjechały.
 */
const PROFILE_COLUMNS =
  'id, display_name, avatar_url, tagline, location, mediums, skills, streak_count, created_at';

type LoadState = 'loading' | 'ready' | 'error';

/**
 * Odczyt języka bez zależności od providera i18n: cookie (źródło prawdy dla
 * SSR) → localStorage → domyślny. Działa po stronie klienta, więc wywołujemy
 * to dopiero w efekcie (żeby nie rozjechać hydratacji).
 */
function readLanguage(): Language {
  if (typeof document !== 'undefined') {
    const prefix = `${LANGUAGE_COOKIE_NAME}=`;
    const match = document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));

    if (match) {
      const value = decodeURIComponent(match.slice(prefix.length));
      if (isLanguage(value)) return value;
    }
  }

  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Prywatny tryb przeglądarki — zostaje domyślny język.
  }

  return DEFAULT_LANGUAGE;
}

export interface ArtistCardSectionProps {
  /** Link do udostępnienia; domyślnie aktualny URL. */
  shareUrl?: string | null;
  className?: string;
}

/**
 * Samowystarczalna sekcja profilu: pobiera profil zalogowanego użytkownika
 * i renderuje gotową kartę artysty z eksportem PNG.
 *
 * Użycie na stronie profilu: `<ArtistCardSection />` — nic więcej.
 */
export function ArtistCardSection({
  shareUrl,
  className,
}: ArtistCardSectionProps) {
  const [profile, setProfile] = useState<ArtistCardProfileRow | null>(null);
  const [works, setWorks] = useState<number | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);

  useEffect(() => {
    setLanguage(readLanguage());
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(language, key, vars),
    [language]
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const { data: auth } = await supabase.auth.getUser();
        const userId = auth.user?.id;

        if (!userId) {
          if (!cancelled) setState('error');
          return;
        }

        const { data, error } = await supabase
          .from('profiles')
          .select(PROFILE_COLUMNS)
          .eq('id', userId)
          .maybeSingle();

        if (cancelled) return;

        if (error) {
          console.error('[artist-card] profile load failed:', error);
          setState('error');
          return;
        }

        setProfile((data ?? null) as ArtistCardProfileRow | null);

        // Licznik prac z galerii — schemat z 0001_init, więc kolumna user_id
        // istnieje zawsze. Błąd nie blokuje karty: po prostu brak licznika.
        const { count } = await supabase
          .from('gallery_items')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId);

        if (cancelled) return;

        setWorks(typeof count === 'number' ? count : null);
        setState('ready');
      } catch (error) {
        console.error('[artist-card] section load failed:', error);
        if (!cancelled) setState('error');
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const data = useMemo(() => {
    if (!profile) return null;

    // Zgodność ze Stats (`loadProfile` z `src/lib/profile-client.ts`):
    // migracja 0001 ustawia `profiles.skills` domyślnie na `'[]'::jsonb`.
    // `loadProfile` traktuje pustą tablicę jak „profil bez statystyk”
    // i podmienia ją na `DEFAULT_SKILLS`. Karta musi zrobić dokładnie to samo —
    // inaczej dla świeżego profilu stats pokazuje wartości startowe, a karta
    // same zera (i dlatego paski się rozjeżdżają).
    //
    // Gdy użytkownik ma już realne paski (mentor je zaktualizował), ścieżka
    // `isEmpty === false` przepuszcza surowy `skills` — dalsza normalizacja
    // (obiekt / `[{key, value}]` / tablica liczb) dzieje się w
    // `readArtistCardSkills` z `lib/artist-card.ts`.
    const raw = profile.skills;
    const isEmpty = !Array.isArray(raw) || raw.length === 0;
    const row: ArtistCardProfileRow = isEmpty
      ? { ...profile, skills: DEFAULT_SKILLS }
      : profile;

    return buildArtistCardData(row, { works });
  }, [profile, works]);

  if (state === 'loading') {
    return (
      <p className={className ? className : 'text-sm text-foreground/50'}>
        {t('artistCard.loading')}
      </p>
    );
  }

  if (state === 'error' || !data) {
    return (
      <p className={className ? className : 'text-sm text-red-400'}>
        {t('artistCard.loadError')}
      </p>
    );
  }

  return (
    <div className={className}>
      <ArtistCardPanel {...data} t={t} shareUrl={shareUrl ?? undefined} />
    </div>
  );
}
