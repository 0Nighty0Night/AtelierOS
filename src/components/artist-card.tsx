'use client';

import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import {
  ARTIST_CARD_SKILL_IDS,
  artistCardAverage,
  artistCardClassIdFromSkills,
  artistCardClassNameKey,
  artistCardMediumKey,
  artistCardRankDescriptionKey,
  artistCardRankFromAverage,
  artistCardRankNameKey,
  artistCardSkillKey,
  artistCardTopSkills,
  clampRankId,
  cleanArtistCardMediums,
  isArtistCardEmpty,
  readArtistCardSkills,
} from '@/lib/artist-card';
import {
  ARTIST_CARD_PALETTES,
  ARTIST_CARD_PALETTE_IDS,
  DEFAULT_ARTIST_CARD_PALETTE,
  artistCardPaletteKey,
  artistCardPaletteStyle,
  loadArtistCardPalette,
  readArtistCardPalette,
  saveArtistCardPalette,
  type ArtistCardPaletteId,
} from '@/lib/artist-card-palette';
import {
  artistCardFileName,
  createArtistCardImage,
  downloadBlob,
} from '@/lib/artist-card-image';

export interface ArtistCardProps {
  name: string;
  handle?: string | null;
  avatarUrl?: string | null;
  /** Krótkie motto / epitet postaci — np. z kolumny `tagline`. */
  tagline?: string | null;
  /** Lokacja — np. z kolumny `location`. */
  location?: string | null;
  /** „Ekwipunek” — id medium z profilu rysunku (nieznane id są pomijane). */
  mediums?: unknown;
  /**
   * Id rangi — 'void' | 'adept' | … Gdy brak lub nieznane, karta wylicza
   * rangę ze średniej (patrz artistCardRankFromAverage).
   */
  rank?: string | null;
  /**
   * Paski umiejętności 0–100. Dowolny kształt — normalizowany w środku przez
   * `readArtistCardSkills`, który rozumie zarówno `Skill[]`
   * (`[{ key, value }]`, domyślny kształt w aplikacji), jak i obiekt
   * `{ anatomy: 42, … }`.
   */
  skills: unknown;
  streak?: number | null;
  works?: number | null;
  friends?: number | null;
  daysSinceStart?: number | null;
  /** Id palety kolorów karty; nieznane wartości degradują do domyślnej. */
  palette?: string | null;
  /** Funkcja tłumaczeń z warstwy i18n. */
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const SKILL_COUNT = ARTIST_CARD_SKILL_IDS.length;
const RADAR_SIZE = 220;
const RADAR_CENTER = RADAR_SIZE / 2;
const RADAR_RADIUS = 84;

function radarPoint(index: number, ratio: number) {
  const angle = (Math.PI * 2 * index) / SKILL_COUNT - Math.PI / 2;
  const r = RADAR_RADIUS * ratio;
  return {
    x: RADAR_CENTER + Math.cos(angle) * r,
    y: RADAR_CENTER + Math.sin(angle) * r,
  };
}

function radarPolygon(ratios: number[]): string {
  return ratios
    .map((ratio, index) => {
      const { x, y } = radarPoint(index, ratio);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-md border border-[color:var(--card-gold)]/25 bg-[color:var(--card-gold)]/5 px-2 py-1.5 text-center">
      <span className="break-words text-[10px] uppercase leading-tight tracking-[0.14em] text-[color:var(--card-gold)]/70">
        {label}
      </span>
      <span className="mt-0.5 break-words text-sm font-semibold leading-tight text-[color:var(--card-ink)]">
        {value}
      </span>
    </div>
  );
}

/**
 * Sama karta — bez przycisków i bez sieci. Można ją wstawić w modal,
 * na stronę profilu albo wyrenderować serwerowo do PNG.
 */
export function ArtistCard({
  name,
  handle,
  avatarUrl,
  tagline,
  location,
  mediums,
  rank,
  skills,
  streak,
  works,
  friends,
  daysSinceStart,
  palette,
  t,
}: ArtistCardProps) {
  const paletteId = readArtistCardPalette(palette);
  const paletteStyle = artistCardPaletteStyle(paletteId) as CSSProperties;

  const safeSkills = useMemo(() => readArtistCardSkills(skills), [skills]);
  const average = artistCardAverage(safeSkills);
  const topSkills = artistCardTopSkills(safeSkills, 3);
  const classId = artistCardClassIdFromSkills(safeSkills);
  const mediumIds = useMemo(() => cleanArtistCardMediums(mediums), [mediums]);

  // Ranga jawna > ranga ze średniej.
  const rankId = clampRankId(rank) ?? artistCardRankFromAverage(average);
  const empty = isArtistCardEmpty(safeSkills);
  const displayName = name?.trim() || t('common.artist');

  const ratios = ARTIST_CARD_SKILL_IDS.map((id) => safeSkills[id] / 100);

  const classLabel = classId
    ? t(artistCardClassNameKey(classId))
    : t('artistCard.unknownClass');

  const classHint =
    topSkills.length === 3
      ? t('artistCard.classSkills', {
          a: t(artistCardSkillKey(topSkills[0])),
          b: t(artistCardSkillKey(topSkills[1])),
          c: t(artistCardSkillKey(topSkills[2])),
        })
      : null;

  const rankLabel = t(artistCardRankNameKey(rankId));
  const rankHint = t(artistCardRankDescriptionKey(rankId));

  const stats: { label: string; value: string }[] = [];
  if (typeof streak === 'number') {
    stats.push({
      label: t('artistCard.streak'),
      value: t('artistCard.streakValue', { n: streak }),
    });
  }
  if (typeof works === 'number') {
    stats.push({ label: t('artistCard.works'), value: String(works) });
  }
  if (typeof friends === 'number') {
    stats.push({ label: t('artistCard.friends'), value: String(friends) });
  }
  if (typeof daysSinceStart === 'number') {
    stats.push({
      label: t('artistCard.days'),
      value: t('artistCard.daysValue', { n: daysSinceStart }),
    });
  }

  return (
    <article
      aria-label={t('artistCard.title')}
      style={paletteStyle}
      className="relative w-full max-w-[520px] overflow-hidden rounded-2xl border border-[color:var(--card-gold)]/40 bg-[color:var(--card-bg)] shadow-[0_18px_60px_-20px_rgba(0,0,0,0.85)]"
    >
      {/* Dekoracyjne narożniki */}
      <span className="pointer-events-none absolute left-2 top-2 h-5 w-5 rounded-tl-md border-l border-t border-[color:var(--card-gold)]/50" />
      <span className="pointer-events-none absolute right-2 top-2 h-5 w-5 rounded-tr-md border-r border-t border-[color:var(--card-gold)]/50" />
      <span className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 rounded-bl-md border-b border-l border-[color:var(--card-gold)]/50" />
      <span className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 rounded-br-md border-b border-r border-[color:var(--card-gold)]/50" />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,color-mix(in_srgb,var(--card-gold)_18%,transparent),transparent_60%)]" />

      <div className="relative px-4 py-5 sm:px-5">
        <p className="text-center text-[10px] uppercase leading-tight tracking-[0.32em] text-[color:var(--card-gold)]/70">
          {t('artistCard.cardLabel')}
        </p>

        {/* Nagłówek: avatar + nick + ranga */}
        <header className="mt-4 flex flex-wrap items-start gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[color:var(--card-gold)]/50 bg-[color:var(--card-panel)]">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-lg font-semibold uppercase text-[color:var(--card-gold)]">
                  {displayName.slice(0, 1)}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="break-words text-lg font-semibold leading-tight text-[color:var(--card-ink)]">
                {displayName}
              </h2>
              {handle ? (
                <p className="break-words text-xs leading-tight text-[color:var(--card-ink)]/45">
                  @{handle}
                </p>
              ) : null}
            </div>
          </div>
          {/*
            Blok rangi: `max-w-[45%]` + `break-words` zamiast `truncate`.
            Wcześniej długie opisy rangi (np. „linia się stabilizuje",
            „mistrzostwo w stylu") były ucinane wielokropkiem na wąskiej
            karcie. Teraz zawijają się do dwóch–trzech linii.
          */}
          <div className="ml-auto min-w-0 max-w-[45%] shrink-0 text-right">
            <p className="text-[10px] uppercase leading-tight tracking-[0.16em] text-[color:var(--card-gold)]/70">
              {t('artistCard.rank')}
            </p>
            <p className="break-words text-sm font-semibold leading-tight text-[color:var(--card-gold-light)]">
              {rankLabel}
            </p>
            <p className="break-words text-[10px] italic leading-tight text-[color:var(--card-ink)]/40">
              {rankHint}
            </p>
          </div>
        </header>

        {/* Epitet + lokacja + ekwipunek */}
        {tagline || location || mediumIds.length ? (
          <div className="mt-3 space-y-1.5">
            {tagline ? (
              <p className="break-words text-[11px] italic leading-snug text-[color:var(--card-ink)]/55">
                {tagline}
              </p>
            ) : null}
            {location || mediumIds.length ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {location ? (
                  <span className="break-words text-[10px] uppercase leading-tight tracking-[0.14em] text-[color:var(--card-ink)]/40">
                    {location}
                  </span>
                ) : null}
                {mediumIds.map((id) => (
                  <span
                    key={id}
                    className="max-w-full break-words rounded-full border border-[color:var(--card-gold)]/30 bg-[color:var(--card-gold)]/5 px-2 py-0.5 text-[10px] leading-tight text-[color:var(--card-gold)]/80"
                  >
                    {t(artistCardMediumKey(id))}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="my-4 h-px bg-gradient-to-r from-transparent via-[color:var(--card-gold)]/40 to-transparent" />

        {/* Klasa postaci */}
        <div className="px-1 text-center">
          <p className="text-[10px] uppercase leading-tight tracking-[0.18em] text-[color:var(--card-gold)]/70">
            {t('artistCard.class')}
          </p>
          <p className="mt-0.5 break-words text-xl font-semibold leading-tight tracking-tight text-[color:var(--card-ink)]">
            {classLabel}
          </p>
          {classHint ? (
            <p className="mt-0.5 break-words text-[11px] leading-snug text-[color:var(--card-ink)]/45">
              {classHint}
            </p>
          ) : null}
        </div>

        {/*
          Radar + wartości.
          Mobile: radar nad listą (kolumna), bo 180 px radaru + lista w jednym
          rzędzie zostawiały listę na ~120 px i ucinały etykiety umiejętności.
          Od `sm`: klasyczny układ dwukolumnowy.
        */}
        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:items-center">
          <svg
            viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
            className="h-[180px] w-[180px] shrink-0"
            role="img"
            aria-label={t('artistCard.skills')}
          >
            {[0.25, 0.5, 0.75, 1].map((ring) => (
              <polygon
                key={ring}
                points={radarPolygon(ARTIST_CARD_SKILL_IDS.map(() => ring))}
                fill="none"
                style={{ stroke: 'var(--card-gold)' }}
                strokeOpacity={ring === 1 ? 0.45 : 0.16}
                strokeWidth={1}
              />
            ))}
            {ARTIST_CARD_SKILL_IDS.map((id, index) => {
              const { x, y } = radarPoint(index, 1);
              return (
                <line
                  key={id}
                  x1={RADAR_CENTER}
                  y1={RADAR_CENTER}
                  x2={x}
                  y2={y}
                  style={{ stroke: 'var(--card-gold)' }}
                  strokeOpacity={0.16}
                  strokeWidth={1}
                />
              );
            })}
            <polygon
              points={radarPolygon(ratios)}
              style={{
                fill: 'var(--card-gold)',
                stroke: 'var(--card-gold-light)',
              }}
              fillOpacity={0.24}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {ratios.map((ratio, index) => {
              const { x, y } = radarPoint(index, ratio);
              return (
                <circle
                  key={ARTIST_CARD_SKILL_IDS[index]}
                  cx={x}
                  cy={y}
                  r={2.4}
                  style={{ fill: 'var(--card-ink)' }}
                />
              );
            })}
          </svg>

          {/*
            Etykieta umiejętności i wartość w jednej linii (zawijanej), pasek
            pod nimi na pełną szerokość. Wcześniej etykieta miała sztywne
            `w-[92px] shrink-0 truncate`, więc dłuższe polskie nazwy
            („Poza, ruch i gest", „Detal, ubiór i styl") kończyły się
            wielokropkiem.
          */}
          <ul className="w-full min-w-0 flex-1 space-y-1.5">
            {ARTIST_CARD_SKILL_IDS.map((id) => (
              <li key={id} className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 break-words text-[11px] leading-tight text-[color:var(--card-ink)]/60">
                    {t(artistCardSkillKey(id))}
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums leading-tight text-[color:var(--card-ink)]/70">
                    {safeSkills[id]}
                  </span>
                </div>
                <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-[color:var(--card-ink)]/10">
                  <span
                    className="block h-full rounded-full bg-[color:var(--card-gold-light)]"
                    style={{ width: `${safeSkills[id]}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>

        {empty ? (
          <p className="mt-3 break-words text-center text-[11px] leading-snug text-[color:var(--card-ink)]/40">
            {t('artistCard.emptySkills')}
          </p>
        ) : null}

        {/* Stopka: średnia + liczniki */}
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div className="flex shrink-0 flex-col items-center rounded-md border border-[color:var(--card-gold)]/40 bg-[color:var(--card-gold)]/10 px-3 py-1.5">
            <span className="text-[10px] uppercase leading-tight tracking-[0.14em] text-[color:var(--card-gold)]/80">
              {t('artistCard.average')}
            </span>
            <span className="text-lg font-semibold leading-none text-[color:var(--card-ink)]">
              {average}
            </span>
          </div>
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 sm:grid-cols-4">
            {stats.map((stat) => (
              <StatPill key={stat.label} label={stat.label} value={stat.value} />
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

export interface ArtistCardPanelProps extends Omit<ArtistCardProps, 'palette'> {
  /** Docelowy link do udostępnienia; domyślnie aktualny URL. */
  shareUrl?: string | null;
  /** Opcjonalna paleta inicjalna — jeśli brak, bierzemy z localStorage. */
  initialPalette?: string | null;
}

/**
 * Karta + pasek akcji (pobierz PNG / udostępnij systemowo / kopiuj link)
 * + wybór kolorystyki. Stan palety trzyma ten komponent, żeby picker i eksport
 * PNG zawsze widziały ten sam kolor.
 */
export function ArtistCardPanel({
  shareUrl,
  initialPalette,
  name,
  rank,
  skills,
  t,
  ...cardProps
}: ArtistCardPanelProps) {
  const { user } = useSession();
  const { language } = useI18n();
  const [status, setStatus] = useState<
    'idle' | 'copied' | 'downloading' | 'error'
  >('idle');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [paletteId, setPaletteId] = useState<ArtistCardPaletteId>(
    initialPalette ? readArtistCardPalette(initialPalette) : DEFAULT_ARTIST_CARD_PALETTE
  );

  // Paletę wczytujemy w efekcie — nie w inicjalizatorze useState — żeby
  // pierwszy render po SSR i pierwszy render po hydratacji wyglądały tak
  // samo (inaczej React zgłosi hydration mismatch).
  useEffect(() => {
    setPaletteId(loadArtistCardPalette());
  }, []);

  useEffect(() => {
    saveArtistCardPalette(paletteId);
  }, [paletteId]);

  const safeSkills = useMemo(() => readArtistCardSkills(skills), [skills]);
  const average = artistCardAverage(safeSkills);
  const rankId = clampRankId(rank) ?? artistCardRankFromAverage(average);
  const classId = artistCardClassIdFromSkills(safeSkills);

  const shareText = useMemo(
    () =>
      t('artistCard.shareText', {
        name: name?.trim() || t('common.artist'),
        rank: t(artistCardRankNameKey(rankId)),
        class: classId
          ? t(artistCardClassNameKey(classId))
          : t('artistCard.unknownClass'),
        average,
      }),
    [average, classId, name, rankId, t]
  );

  const flash = useCallback((next: 'copied' | 'error', message?: string) => {
    setStatus(next);
    setErrorText(next === 'error' ? message ?? null : null);
    window.setTimeout(() => {
      setStatus((current) => (current === next ? 'idle' : current));
    }, 2600);
  }, []);

  const resolveUrl = useCallback(() => {
    if (shareUrl) return shareUrl;
    if (typeof window !== 'undefined') return window.location.href;
    return null;
  }, [shareUrl]);

  const handleShare = useCallback(async () => {
    const url = resolveUrl();
    const text = url ? `${shareText}\n${url}` : shareText;

    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
      ) {
        await navigator.share({
          title: name?.trim() || t('common.artist'),
          text: shareText,
          url: url ?? undefined,
        });
        return;
      }
      await navigator.clipboard.writeText(text);
      flash('copied');
    } catch (error) {
      // Anulowanie systemowego dialogu nie jest błędem.
      if (error instanceof Error && error.name === 'AbortError') return;
      flash('error', t('artistCard.copyError'));
    }
  }, [flash, name, resolveUrl, shareText, t]);

  const handleCopyLink = useCallback(async () => {
    const url = resolveUrl();
    if (!url) {
      flash('error', t('artistCard.copyError'));
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      flash('copied');
    } catch {
      flash('error', t('artistCard.copyError'));
    }
  }, [flash, resolveUrl, t]);

  const handleDownload = useCallback(async () => {
    setStatus('downloading');
    setErrorText(null);
    try {
      // Ocena ludzi (Community) → pieczątka; brak ocen = karta bez niej.
      let peer: { total: number; raters: number } | null = null;
      if (user) {
        const { data } = await createClient()
          .from('community_author_scores')
          .select('total_avg, ratings_received')
          .eq('user_id', user.id)
          .maybeSingle();
        if (data?.total_avg != null) {
          peer = { total: Number(data.total_avg), raters: Number(data.ratings_received) };
        }
      }
      const blob = await createArtistCardImage({
        ...cardProps,
        peer,
        language,
        name,
        rank: rankId,
        skills: safeSkills,
        palette: paletteId,
        t,
      });
      downloadBlob(blob, artistCardFileName(name));
      setStatus('idle');
    } catch (error) {
      console.error('[artist-card] png export failed:', error);
      flash('error', t('artistCard.downloadError'));
    }
  }, [cardProps, flash, language, name, paletteId, rankId, safeSkills, t, user]);

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="break-words text-base font-semibold leading-tight text-foreground">
            {t('artistCard.title')}
          </h2>
          <p className="break-words text-xs leading-tight text-foreground/50">
            {t('artistCard.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={status === 'downloading'}
            className="rounded-md border border-[#c9a227]/60 bg-[#c9a227]/20 px-3 py-1.5 text-xs font-semibold text-[#e8c96a] transition hover:bg-[#c9a227]/30 disabled:cursor-wait disabled:opacity-60"
          >
            {status === 'downloading'
              ? t('artistCard.downloading')
              : t('artistCard.download')}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="rounded-md border border-[#c9a227]/50 bg-[#c9a227]/10 px-3 py-1.5 text-xs font-medium text-[#c9a227] transition hover:bg-[#c9a227]/20"
          >
            {status === 'copied'
              ? t('artistCard.copied')
              : t('artistCard.share')}
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="rounded-md border border-foreground/15 px-3 py-1.5 text-xs font-medium text-foreground/70 transition hover:bg-foreground/5"
          >
            {t('artistCard.copyLink')}
          </button>
        </div>
      </header>

      {status === 'error' && errorText ? (
        <p className="break-words text-xs text-red-400">{errorText}</p>
      ) : null}

      <ArtistCard
        {...cardProps}
        name={name}
        rank={rankId}
        skills={safeSkills}
        palette={paletteId}
        t={t}
      />

      {/* Wybór kolorystyki — pod kartą, więc próbniki nie zasłaniają treści. */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="font-mono text-[10px] uppercase leading-tight tracking-[0.18em] text-ink-muted">
          {t('artistCard.palette.label')}
        </span>
        <div className="flex items-center gap-1.5">
          {ARTIST_CARD_PALETTE_IDS.map((id) => {
            const p = ARTIST_CARD_PALETTES[id];
            const active = id === paletteId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPaletteId(id)}
                aria-label={t(artistCardPaletteKey(id))}
                aria-pressed={active}
                title={t(artistCardPaletteKey(id))}
                className={[
                  'h-6 w-6 rounded-full border-2 transition',
                  active
                    ? 'scale-110 opacity-100'
                    : 'opacity-60 hover:opacity-100',
                ].join(' ')}
                style={{
                  background: `linear-gradient(135deg, ${p.gold}, ${p.goldLight})`,
                  borderColor: active ? p.ink : 'transparent',
                  boxShadow: active
                    ? `0 0 0 2px ${p.bg}, 0 0 0 4px ${p.gold}`
                    : undefined,
                }}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
