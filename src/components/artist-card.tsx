'use client';

import { useI18n } from '@/lib/i18n/context';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './artist-card.css';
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
  ARTIST_CARD_STYLES,
  STYLE_PALETTE,
  artistCardRarity,
  artistCardSerial,
  loadArtistCardStyle,
  readArtistCardStyle,
  saveArtistCardStyle,
  type ArtistCardStyleId,
} from '@/lib/artist-card-style';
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
  /** Ocena ludzi (Community) — pieczątka „nie AI” w podglądzie i w PNG. */
  peer?: { total: number; raters: number; language?: 'pl' | 'en' } | null;
  /** Id palety kolorów karty; nieznane wartości degradują do domyślnej. */
  palette?: string | null;
  /** Styl karty: atelier | cyber | japan. */
  cardStyle?: string | null;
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

/**
 * Sama karta — kolekcjonerska, w jednym z trzech stylów (`cardStyle`).
 * Przechyla się za kursorem, a „folia” łapie światło; siła refleksu rośnie z rangą.
 * Style i animacje: artist-card.css.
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
  cardStyle,
  peer,
  t,
}: ArtistCardProps) {
  const paletteId = readArtistCardPalette(palette);
  const style = readArtistCardStyle(cardStyle);
  const stageRef = useRef<HTMLDivElement>(null);

  const safeSkills = useMemo(() => readArtistCardSkills(skills), [skills]);
  const average = artistCardAverage(safeSkills);
  const topSkills = artistCardTopSkills(safeSkills, 3);
  const classId = artistCardClassIdFromSkills(safeSkills);
  const mediumIds = useMemo(() => cleanArtistCardMediums(mediums), [mediums]);

  const rankId = clampRankId(rank) ?? artistCardRankFromAverage(average);
  const rarity = artistCardRarity(rankId);
  const empty = isArtistCardEmpty(safeSkills);
  const displayName = name?.trim() || t('common.artist');
  const ratios = ARTIST_CARD_SKILL_IDS.map((id) => safeSkills[id] / 100);

  const classLabel = classId ? t(artistCardClassNameKey(classId)) : t('artistCard.unknownClass');
  const classHint =
    topSkills.length === 3
      ? t('artistCard.classSkills', {
          a: t(artistCardSkillKey(topSkills[0])),
          b: t(artistCardSkillKey(topSkills[1])),
          c: t(artistCardSkillKey(topSkills[2])),
        })
      : null;

  const stats: { label: string; value: string }[] = [];
  if (typeof streak === 'number') stats.push({ label: t('artistCard.streak'), value: t('artistCard.streakValue', { n: streak }) });
  if (typeof works === 'number') stats.push({ label: t('artistCard.works'), value: String(works) });
  if (typeof friends === 'number') stats.push({ label: t('artistCard.friends'), value: String(friends) });
  if (typeof daysSinceStart === 'number') stats.push({ label: t('artistCard.days'), value: t('artistCard.daysValue', { n: daysSinceStart }) });

  // Przechył 3D + pozycja refleksu z kursora/palca (CSS vars na karcie).
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    const card = stage?.firstElementChild as HTMLElement | null;
    if (!stage || !card) return;
    const r = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    card.style.setProperty('--ry', `${((px - 0.5) * 14).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((0.5 - py) * 12).toFixed(2)}deg`);
    stage.dataset.live = '1';
  };
  const onLeave = () => {
    const stage = stageRef.current;
    const card = stage?.firstElementChild as HTMLElement | null;
    if (!stage || !card) return;
    ['--rx', '--ry'].forEach((k) => card.style.setProperty(k, '0deg'));
    stage.dataset.live = '0';
  };

  return (
    <div ref={stageRef} className="ac-stage" onPointerMove={onMove} onPointerLeave={onLeave}>
      <article
        aria-label={t('artistCard.title')}
        data-cs={style}
        className="ac"
        style={{ ...(artistCardPaletteStyle(paletteId) as CSSProperties), ['--rar' as string]: rarity }}
      >
        <div className="ac-deco" aria-hidden />
        <div className="ac-foil" aria-hidden />
        <div className="ac-body" data-seal={Array.from(displayName)[0]?.toUpperCase() ?? '?'}>
          <div className="ac-top">
            <span>{t('artistCard.collector')}</span>
            <span>
              <span className="ac-stars" aria-hidden>{'★'.repeat(rarity)}</span> N° {artistCardSerial(handle || displayName)}
            </span>
          </div>
          {peer && peer.raters > 0 && (
            <p className="ac-peer">
              ✦ Atelier OS Community · {peer.total.toFixed(1)}/10 ·{' '}
              {peer.language === 'en' ? 'rated by people, not AI' : 'ocena ludzi, nie AI'}
            </p>
          )}

          <div className="ac-hero">
            <div className="ac-avatar">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={displayName} />
              ) : (
                Array.from(displayName)[0]?.toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h2 className="ac-name">{displayName}</h2>
              {handle ? <p className="ac-handle">@{handle}</p> : null}
              {tagline ? <p className="ac-tag">{tagline}</p> : null}
            </div>
          </div>

          <div className="ac-rankrow">
            <div>
              <p className="ac-cap">{t('artistCard.rank')}</p>
              <p className="ac-rank">{t(artistCardRankNameKey(rankId))}</p>
            </div>
            <p className="ac-rankhint">{t(artistCardRankDescriptionKey(rankId))}</p>
          </div>

          <div className="ac-class">
            <p className="ac-cap">{t('artistCard.class')}</p>
            <p className="ac-classname">{classLabel}</p>
            {classHint ? <p className="ac-classhint">{classHint}</p> : null}
          </div>

          <div className="ac-viz">
            <svg viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`} className="ac-radar" role="img" aria-label={t('artistCard.skills')}>
              {[0.25, 0.5, 0.75, 1].map((ring) => (
                <polygon
                  key={ring}
                  points={radarPolygon(ARTIST_CARD_SKILL_IDS.map(() => ring))}
                  fill="none"
                  style={{ stroke: 'var(--card-gold)' }}
                  strokeOpacity={ring === 1 ? 0.5 : 0.16}
                />
              ))}
              {ARTIST_CARD_SKILL_IDS.map((id, index) => {
                const { x, y } = radarPoint(index, 1);
                return <line key={id} x1={RADAR_CENTER} y1={RADAR_CENTER} x2={x} y2={y} style={{ stroke: 'var(--card-gold)' }} strokeOpacity={0.16} />;
              })}
              <polygon
                className="ac-poly"
                points={radarPolygon(ratios)}
                style={{ fill: 'var(--card-gold)', stroke: 'var(--card-gold-light)' }}
                fillOpacity={0.3}
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
              {ratios.map((ratio, index) => {
                const { x, y } = radarPoint(index, ratio);
                return <circle key={ARTIST_CARD_SKILL_IDS[index]} className="ac-poly" cx={x} cy={y} r={2.6} style={{ fill: 'var(--card-ink)' }} />;
              })}
            </svg>
            <ul className="ac-bars">
              {ARTIST_CARD_SKILL_IDS.map((id) => (
                <li key={id}>
                  <div className="ac-bar-l"><span>{t(artistCardSkillKey(id))}</span><b>{safeSkills[id]}</b></div>
                  <span className="ac-track"><span className="ac-fill" style={{ width: `${safeSkills[id]}%` }} /></span>
                </li>
              ))}
            </ul>
          </div>

          {empty ? <p className="text-center text-[11px] opacity-50">{t('artistCard.emptySkills')}</p> : null}

          {location || mediumIds.length ? (
            <div className="ac-chips">
              {location ? <span className="ac-chip">{location}</span> : null}
              {mediumIds.map((id) => (
                <span key={id} className="ac-chip">{t(artistCardMediumKey(id))}</span>
              ))}
            </div>
          ) : null}

          <div className="ac-foot">
            <div className="ac-avg">
              <span className="ac-cap">{t('artistCard.average')}</span>
              <b>{average}</b>
            </div>
            <div className="ac-stats">
              {stats.map((stat) => (
                <div key={stat.label} className="ac-stat"><span>{stat.label}</span><b>{stat.value}</b></div>
              ))}
            </div>
          </div>
        </div>
      </article>
    </div>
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
  const [cardStyle, setCardStyle] = useState<ArtistCardStyleId>('atelier');
  useEffect(() => {
    setPaletteId(loadArtistCardPalette());
    setCardStyle(loadArtistCardStyle());
  }, []);

  // Zmiana stylu proponuje pasującą paletę (Cyberpunk → Neon, Japonia → Sakura); można ją zmienić ręcznie.
  const pickStyle = (id: ArtistCardStyleId) => {
    setCardStyle(id);
    setPaletteId(STYLE_PALETTE[id]);
    saveArtistCardStyle(id);
  };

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
      const blob = await createArtistCardImage({
        ...cardProps,
        peer: cardProps.peer,
        language,
        name,
        rank: rankId,
        skills: safeSkills,
        palette: paletteId,
        cardStyle,
        t,
      });
      downloadBlob(blob, artistCardFileName(name));
      setStatus('idle');
    } catch (error) {
      console.error('[artist-card] png export failed:', error);
      flash('error', t('artistCard.downloadError'));
    }
  }, [cardProps, cardStyle, flash, language, name, paletteId, rankId, safeSkills, t]);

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
        cardStyle={cardStyle}
        t={t}
      />
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/70">{t('artistCard.tiltHint')}</p>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="font-mono text-[10px] uppercase leading-tight tracking-[0.18em] text-ink-muted">
          {t('artistCard.style.label')}
        </span>
        {ARTIST_CARD_STYLES.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={cardStyle === id}
            onClick={() => pickStyle(id)}
            className={`rounded-full border px-3 py-1 text-xs transition ${cardStyle === id ? 'border-primary bg-primary/15 text-ink' : 'border-line text-ink-muted hover:text-ink'}`}
          >
            {t(`artistCard.style.${id}` as TranslationKey)}
          </button>
        ))}
      </div>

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
