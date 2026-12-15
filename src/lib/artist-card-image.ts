/**
 * Eksport karty artysty do PNG — rysowany bezpośrednio na <canvas>.
 *
 * Zalety takiego podejścia: zero nowych zależności (nie ma html-to-image ani
 * next/og), działa w przeglądarce, nie wymaga sesji po stronie serwera i daje
 * powtarzalny plik 1080×1350 (format 4:5 — Instagram / Story).
 *
 * Plik jest bezpieczny do importu w SSR: `document` używamy wyłącznie
 * wewnątrz funkcji, więc moduł można zaimportować także w komponencie
 * serwerowym, bez efektów ubocznych.
 *
 * Paleta kolorów pochodzi z `artist-card-palette.ts` — ten sam zestaw
 * pięciu wariantów, co w podglądzie DOM, więc plik wychodzi 1:1 z tym,
 * co widać na stronie.
 */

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
  readArtistCardSkills,
} from './artist-card';
import {
  artistCardRarity,
  artistCardSerial,
  readArtistCardStyle,
  type ArtistCardStyleId,
} from './artist-card-style';
import { drawPeerStamp, type PeerScore } from './peer-stamp';
import {
  ARTIST_CARD_PALETTES,
  readArtistCardPalette,
} from './artist-card-palette';

export const ARTIST_CARD_IMAGE_WIDTH = 1080;
export const ARTIST_CARD_IMAGE_HEIGHT = 1350;

const PAD = 64;
const SYSTEM_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
// Rodzina tekstu ustawiana na czas jednego renderu (createArtistCardImage); font(...,'display') = nagłówkowa.
let bodyFamily = SYSTEM_STACK;
let displayFamily = SYSTEM_STACK;

/** Czyta rodzinę z next/font (zmienna CSS na <body>) i czeka na załadowanie pliku. */
async function cssFamily(varName: string, fallback: string): Promise<string> {
  const raw = getComputedStyle(document.body).getPropertyValue(varName).trim();
  if (!raw) return fallback;
  const family = `${raw}, ${fallback}`;
  try {
    await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px ${family}`, 'AaĄąŻż0')));
  } catch {
    /* brak fontu = fallback systemowy */
  }
  return family;
}

export interface ArtistCardImageInput {
  name: string;
  handle?: string | null;
  avatarUrl?: string | null;
  tagline?: string | null;
  location?: string | null;
  mediums?: unknown;
  rank?: string | null;
  skills: unknown;
  streak?: number | null;
  works?: number | null;
  friends?: number | null;
  daysSinceStart?: number | null;
  /** Id palety kolorów (Atelier/Midnight/…). Nieznane wartości → domyślna. */
  palette?: string | null;
  /** Styl karty: atelier | cyber | japan. */
  cardStyle?: string | null;
  /** Średnia ocen ludzi z krytyki Community — rysuje pieczątkę „nie AI”. */
  peer?: PeerScore | null;
  language?: 'pl' | 'en';
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

// ---------------------------------------------------------------------------
// Pomocnicze funkcje rysujące
// ---------------------------------------------------------------------------

function font(weight: number, size: number, style: 'normal' | 'italic' = 'normal', display = false): string {
  return `${style} ${weight} ${size}px ${display ? displayFamily : bodyFamily}`;
}

/** Zamienia hex (#rrggbb lub #rgb) na `rgba(..., alpha)` — canvas nie zna CSS vars. */
function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? `${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`
      : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const value = text ?? '';
  if (ctx.measureText(value).width <= maxWidth) return value;

  let out = '';
  for (const char of Array.from(value)) {
    if (ctx.measureText(`${out}${char}…`).width > maxWidth) break;
    out += char;
  }
  return out ? `${out.trimEnd()}…` : '…';
}

export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = (text ?? '').split(/\s+/).filter(Boolean);
  if (!words.length || maxLines < 1) return [];

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;

    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (lines.length === maxLines - 1) {
      const rest = [current, ...words.slice(i)].join(' ');
      lines.push(fitText(ctx, rest, maxWidth));
      return lines;
    }

    if (current) lines.push(current);
    current = word;
  }

  if (current) lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = fitText(ctx, `${lines[maxLines - 1]} …`, maxWidth);
  }

  return lines;
}

/** Rysuje tekst z ręcznym trackingiem (canvas nie ma letter-spacing w Safari). */
export function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  spacing: number
): void {
  const chars = Array.from(text);
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) +
    spacing * Math.max(0, chars.length - 1);

  const previousAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  let x = centerX - total / 2;
  chars.forEach((char, index) => {
    ctx.fillText(char, x, y);
    x += widths[index] + spacing;
  });

  ctx.textAlign = previousAlign;
}

interface ChipItem {
  text: string;
  kind: 'location' | 'medium';
}

/** Rysuje rząd „chipsów” (lokacja + ekwipunek). Zwraca dolny Y. */
function drawChips(
  ctx: CanvasRenderingContext2D,
  items: ChipItem[],
  startX: number,
  startY: number,
  maxWidth: number,
  palette: { gold: string; ink: string; goldLight: string }
): number {
  const height = 40;
  const gap = 12;

  ctx.font = font(500, 20);
  ctx.textBaseline = 'middle';

  let x = startX;
  let y = startY;

  for (const item of items) {
    const width = ctx.measureText(item.text).width + 36;
    if (x + width > startX + maxWidth && x > startX) {
      x = startX;
      y += height + gap;
    }

    roundRect(ctx, x, y, width, height, height / 2);
    ctx.fillStyle = withAlpha(palette.gold, 0.10);
    ctx.fill();
    ctx.strokeStyle = withAlpha(palette.gold, 0.35);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle =
      item.kind === 'location'
        ? withAlpha(palette.ink, 0.55)
        : withAlpha(palette.goldLight, 0.9);
    ctx.fillText(
      fitText(ctx, item.text, width - 30),
      x + 18,
      y + height / 2 + 1
    );

    x += width + gap;
  }

  ctx.textBaseline = 'alphabetic';
  return y + height;
}

function drawSoftDivider(
  ctx: CanvasRenderingContext2D,
  y: number,
  gold: string
): void {
  const gradient = ctx.createLinearGradient(PAD, y, ARTIST_CARD_IMAGE_WIDTH - PAD, y);
  gradient.addColorStop(0, withAlpha(gold, 0));
  gradient.addColorStop(0.5, withAlpha(gold, 0.5));
  gradient.addColorStop(1, withAlpha(gold, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(PAD, y, ARTIST_CARD_IMAGE_WIDTH - PAD * 2, 2);
}

function radarPoint(
  cx: number,
  cy: number,
  radius: number,
  index: number,
  ratio: number
): { x: number; y: number } {
  const angle =
    (Math.PI * 2 * index) / ARTIST_CARD_SKILL_IDS.length - Math.PI / 2;
  return {
    x: cx + Math.cos(angle) * radius * ratio,
    y: cy + Math.sin(angle) * radius * ratio,
  };
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) return;

  const scale = Math.max(w / width, h / height);
  const drawW = width * scale;
  const drawH = height * scale;
  ctx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
}

export function loadImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// ---------------------------------------------------------------------------
// Publiczne API
// ---------------------------------------------------------------------------

/** Nazwa pliku z nickiem (bez polskich znaków, z bezpiecznym fallbackiem). */
export function artistCardFileName(name: string | null | undefined): string {
  const base = (name ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

  return `atelier-os-karta-${base || 'artysty'}.png`;
}

/** Wymusza pobranie Bloba jako pliku (bez zależności). */
export function downloadBlob(blob: Blob, fileName: string): void {
  if (typeof document === 'undefined') return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function createArtistCardImage(
  input: ArtistCardImageInput
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Kartę PNG można wyrenderować tylko w przeglądarce.');
  }

  const W = ARTIST_CARD_IMAGE_WIDTH;
  const H = ARTIST_CARD_IMAGE_HEIGHT;

  const palette = ARTIST_CARD_PALETTES[readArtistCardPalette(input.palette)];

  const cs: ArtistCardStyleId = readArtistCardStyle(input.cardStyle);
  if (cs === 'cyber') {
    bodyFamily = await cssFamily('--font-space', SYSTEM_STACK);
    displayFamily = bodyFamily;
  } else if (cs === 'japan') {
    bodyFamily = await cssFamily('--font-zen', SYSTEM_STACK);
    displayFamily = bodyFamily;
  } else {
    bodyFamily = SYSTEM_STACK;
    displayFamily = await cssFamily('--font-cormorant-card', 'Georgia, serif');
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nie jest dostępny w tej przeglądarce.');

  const skills = readArtistCardSkills(input.skills);
  const average = artistCardAverage(skills);
  const rankId = clampRankId(input.rank) ?? artistCardRankFromAverage(average);
  const classId = artistCardClassIdFromSkills(skills);
  const topSkills = artistCardTopSkills(skills, 3);
  const mediumIds = cleanArtistCardMediums(input.mediums).slice(0, 4);
  const displayName = input.name?.trim() || input.t('common.artist');

  // ---- tło + poświata + styl ----
  // Kształt karty: Cyber ma ścięte rogi, Japonia duże zaokrąglenie (reszta przezroczysta).
  ctx.save();
  ctx.beginPath();
  if (cs === 'cyber') {
    const c = 60;
    ctx.moveTo(c, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H - c); ctx.lineTo(W - c, H); ctx.lineTo(0, H); ctx.lineTo(0, c);
    ctx.closePath();
  } else {
    roundRect(ctx, 0, 0, W, H, cs === 'japan' ? 90 : 40);
  }
  ctx.clip();

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, -140, 0, W / 2, -140, 940);
  glow.addColorStop(0, withAlpha(palette.gold, 0.30));
  glow.addColorStop(1, withAlpha(palette.gold, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  if (cs === 'cyber') {
    ctx.strokeStyle = withAlpha(palette.gold, 0.08);
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
  } else if (cs === 'japan') {
    // słońce + fale seigaiha u dołu
    ctx.fillStyle = withAlpha(palette.gold, 0.4);
    ctx.beginPath(); ctx.arc(W - 130, 130, 54, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = withAlpha(palette.gold, 0.2);
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row++) {
      for (let x = -40 + (row % 2) * 40; x < W + 40; x += 80) {
        for (const r of [38, 26, 14]) {
          ctx.beginPath(); ctx.arc(x, H + 2 + row * 22 - 40, r, Math.PI, 0); ctx.stroke();
        }
      }
    }
  }

  // Folia: refleks tęczowy, mocniejszy przy wyższej randze.
  const rarity = artistCardRarity(clampRankId(input.rank) ?? artistCardRankFromAverage(artistCardAverage(readArtistCardSkills(input.skills))));
  const foil = ctx.createLinearGradient(0, 0, W, H);
  ['#ff7ab6', '#ffd86b', '#7dffb0', '#6bd3ff', '#b88aff'].forEach((c, i, a) => foil.addColorStop(i / (a.length - 1), c));
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.07 + rarity * 0.05;
  ctx.fillStyle = foil;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // ---- ramki ----
  ctx.strokeStyle = withAlpha(palette.gold, cs === 'cyber' ? 0.7 : 0.45);
  ctx.lineWidth = 2;
  if (cs === 'cyber') {
    const c = 52;
    ctx.beginPath();
    ctx.moveTo(30 + c, 30); ctx.lineTo(W - 30, 30); ctx.lineTo(W - 30, H - 30 - c); ctx.lineTo(W - 30 - c, H - 30); ctx.lineTo(30, H - 30); ctx.lineTo(30, 30 + c);
    ctx.closePath(); ctx.stroke();
  } else if (cs === 'japan') {
    roundRect(ctx, 30.5, 30.5, W - 61, H - 61, 62); ctx.stroke();
    ctx.setLineDash([2, 10]); ctx.strokeStyle = withAlpha(palette.gold, 0.35);
    roundRect(ctx, 46.5, 46.5, W - 93, H - 93, 50); ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeRect(30.5, 30.5, W - 61, H - 61);
    ctx.strokeStyle = withAlpha(palette.gold, 0.14);
    ctx.strokeRect(46.5, 46.5, W - 93, H - 93);
    // złocone narożniki
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 3;
    for (const [x, y, dx, dy] of [[56, 56, 1, 1], [W - 56, 56, -1, 1], [56, H - 56, 1, -1], [W - 56, H - 56, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * 40, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * 40); ctx.stroke();
    }
  }
  ctx.restore();

  // ---- nagłówek karty ----
  ctx.fillStyle = withAlpha(palette.gold, 0.75);
  ctx.font = font(600, 22);
  drawSpacedText(
    ctx,
    input.t('artistCard.cardLabel').toUpperCase(),
    W / 2,
    134,
    6
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = withAlpha(palette.goldLight, 0.9);
  ctx.font = font(600, 20);
  ctx.fillText(`${'★'.repeat(rarity)}  N° ${artistCardSerial(input.handle || displayName)}`, W - PAD, 100);
  ctx.textAlign = 'center';

  if (input.peer && input.peer.raters > 0) {
    drawPeerStamp(ctx, input.peer, input.language ?? 'pl', W - 150, 250, 100, {
      serif: 'Georgia, serif',
      mono: 'ui-monospace, monospace',
    });
    ctx.textBaseline = 'alphabetic';
  }

  // ---- avatar ----
  const avatarR = 60;
  const avatarCx = PAD + avatarR;
  const avatarCy = 272;

  const avatar = await loadImage(input.avatarUrl);

  const avatarPath = () => {
    ctx.beginPath();
    if (cs === 'cyber') {
      const x = avatarCx - avatarR, y = avatarCy - avatarR, d = avatarR * 2, c = 26;
      ctx.moveTo(x + c, y); ctx.lineTo(x + d, y); ctx.lineTo(x + d, y + d - c); ctx.lineTo(x + d - c, y + d); ctx.lineTo(x, y + d); ctx.lineTo(x, y + c);
    } else if (cs === 'atelier') {
      // okno łukowe: półkole u góry, lekko zaokrąglony dół
      ctx.moveTo(avatarCx - avatarR, avatarCy + avatarR - 14);
      ctx.lineTo(avatarCx - avatarR, avatarCy);
      ctx.arc(avatarCx, avatarCy, avatarR, Math.PI, 0);
      ctx.lineTo(avatarCx + avatarR, avatarCy + avatarR - 14);
      ctx.quadraticCurveTo(avatarCx + avatarR, avatarCy + avatarR, avatarCx + avatarR - 14, avatarCy + avatarR);
      ctx.lineTo(avatarCx - avatarR + 14, avatarCy + avatarR);
      ctx.quadraticCurveTo(avatarCx - avatarR, avatarCy + avatarR, avatarCx - avatarR, avatarCy + avatarR - 14);
    } else {
      ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
    }
    ctx.closePath();
  };

  ctx.save();
  avatarPath();
  ctx.fillStyle = palette.panel;
  ctx.fill();
  ctx.clip();

  if (avatar) {
    drawCoverImage(
      ctx,
      avatar,
      avatarCx - avatarR,
      avatarCy - avatarR,
      avatarR * 2,
      avatarR * 2
    );
  } else {
    ctx.fillStyle = palette.gold;
    ctx.font = font(700, 44);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      Array.from(displayName)[0]?.toUpperCase() ?? '?',
      avatarCx,
      avatarCy + 2
    );
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  avatarPath();
  ctx.strokeStyle = withAlpha(palette.gold, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();

  if (cs === 'japan') {
    // pieczęć hanko z inicjałem
    ctx.save();
    ctx.translate(avatarCx + avatarR - 6, avatarCy + avatarR - 6);
    ctx.rotate(0.14);
    roundRect(ctx, -24, -24, 48, 48, 9);
    ctx.fillStyle = palette.gold;
    ctx.fill();
    ctx.fillStyle = palette.bg;
    ctx.font = font(700, 28, 'normal', true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(Array.from(displayName)[0]?.toUpperCase() ?? '?', 0, 2);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }

  // ---- nick / handle / ranga ----
  const rankBlockWidth = 300;
  const nameX = avatarCx + avatarR + 28;
  const nameMaxWidth = W - PAD - rankBlockWidth - nameX;

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.ink;
  ctx.font = font(700, cs === 'atelier' ? 50 : 42, 'normal', true);
  ctx.fillText(fitText(ctx, cs === 'cyber' ? displayName.toUpperCase() : displayName, nameMaxWidth), nameX, 262);

  if (input.handle) {
    ctx.fillStyle = withAlpha(palette.ink, 0.45);
    ctx.font = font(500, 22);
    ctx.fillText(fitText(ctx, `@${input.handle}`, nameMaxWidth), nameX, 302);
  }

  const rankRight = W - PAD;

  ctx.textAlign = 'right';
  ctx.fillStyle = withAlpha(palette.gold, 0.75);
  ctx.font = font(600, 18);
  ctx.fillText(input.t('artistCard.rank').toUpperCase(), rankRight, 226);

  ctx.fillStyle = palette.goldLight;
  ctx.font = font(700, 36, 'normal', true);
  ctx.fillText(input.t(artistCardRankNameKey(rankId)), rankRight, 268);

  ctx.fillStyle = withAlpha(palette.ink, 0.42);
  ctx.font = font(400, 20, 'italic');
  ctx.fillText(
    fitText(ctx, input.t(artistCardRankDescriptionKey(rankId)), rankBlockWidth),
    rankRight,
    302
  );

  drawSoftDivider(ctx, 372, palette.gold);

  // ---- epitet / lokacja / ekwipunek ----
  let cursor = 420;

  if (input.tagline) {
    ctx.textAlign = 'left';
    ctx.fillStyle = withAlpha(palette.ink, 0.62);
    ctx.font = font(400, 26, 'italic');

    const lines = wrapText(ctx, input.tagline, W - PAD * 2, 2);
    lines.forEach((line, index) => ctx.fillText(line, PAD, cursor + index * 36));
    cursor += lines.length * 36;
  }

  const chips: ChipItem[] = [];
  if (input.location) {
    chips.push({ text: input.location.toUpperCase(), kind: 'location' });
  }
  mediumIds.forEach((id) => {
    chips.push({ text: input.t(artistCardMediumKey(id)), kind: 'medium' });
  });

  if (chips.length) {
    cursor += 18;
    cursor =
      drawChips(ctx, chips, PAD, cursor, W - PAD * 2, palette) + 10;
  }

  // ---- klasa postaci ----
  cursor += 40;

  ctx.textAlign = 'center';
  ctx.fillStyle = withAlpha(palette.gold, 0.75);
  ctx.font = font(600, 20);
  drawSpacedText(ctx, input.t('artistCard.class').toUpperCase(), W / 2, cursor, 4);

  cursor += 52;
  ctx.fillStyle = palette.ink;
  ctx.font = font(700, 56, 'normal', true);
  ctx.fillText(
    fitText(
      ctx,
      classId
        ? input.t(artistCardClassNameKey(classId))
        : input.t('artistCard.unknownClass'),
      W - PAD * 2
    ),
    W / 2,
    cursor
  );

  if (topSkills.length === 3) {
    cursor += 34;
    ctx.fillStyle = withAlpha(palette.ink, 0.45);
    ctx.font = font(400, 22);
    ctx.fillText(
      fitText(
        ctx,
        input.t('artistCard.classSkills', {
          a: input.t(artistCardSkillKey(topSkills[0])),
          b: input.t(artistCardSkillKey(topSkills[1])),
          c: input.t(artistCardSkillKey(topSkills[2])),
        }),
        W - PAD * 2
      ),
      W / 2,
      cursor
    );
  }

  // ---- radar + paski ----
  const statsTop = H - 196;
  const statsHeight = 92;

  const radarTop = cursor + 26;
  const radarSpace = Math.max(220, statsTop - 48 - radarTop);
  const radarR = Math.max(96, Math.min(168, radarSpace / 2));
  const radarCx = PAD + radarR;
  const radarCy = radarTop + radarSpace / 2;

  for (const ratio of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    ARTIST_CARD_SKILL_IDS.forEach((_, index) => {
      const point = radarPoint(radarCx, radarCy, radarR, index, ratio);
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.strokeStyle =
      ratio === 1 ? withAlpha(palette.gold, 0.45) : withAlpha(palette.gold, 0.16);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ARTIST_CARD_SKILL_IDS.forEach((_, index) => {
    const point = radarPoint(radarCx, radarCy, radarR, index, 1);
    ctx.beginPath();
    ctx.moveTo(radarCx, radarCy);
    ctx.lineTo(point.x, point.y);
    ctx.strokeStyle = withAlpha(palette.gold, 0.16);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  ctx.beginPath();
  ARTIST_CARD_SKILL_IDS.forEach((id, index) => {
    const point = radarPoint(radarCx, radarCy, radarR, index, skills[id] / 100);
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fillStyle = withAlpha(palette.gold, 0.24);
  ctx.fill();
  ctx.strokeStyle = palette.goldLight;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ARTIST_CARD_SKILL_IDS.forEach((id, index) => {
    const point = radarPoint(radarCx, radarCy, radarR, index, skills[id] / 100);
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = palette.ink;
    ctx.fill();
  });

  const barsLeft = radarCx + radarR + 52;
  const barsWidth = W - PAD - barsLeft;
  const rowHeight = Math.min(46, radarSpace / 6);
  const rowsTop = radarCy - (rowHeight * 6) / 2 + rowHeight / 2;

  const labelWidth = Math.min(190, barsWidth * 0.42);
  const barX = barsLeft + labelWidth + 12;
  const barWidth = Math.max(60, barsWidth - labelWidth - 70);

  ARTIST_CARD_SKILL_IDS.forEach((id, index) => {
    const rowY = rowsTop + index * rowHeight;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = withAlpha(palette.ink, 0.6);
    ctx.font = font(500, 20);
    ctx.fillText(
      fitText(ctx, input.t(artistCardSkillKey(id)), labelWidth),
      barsLeft,
      rowY
    );

    roundRect(ctx, barX, rowY - 5, barWidth, 10, 5);
    ctx.fillStyle = withAlpha(palette.ink, 0.12);
    ctx.fill();

    const value = skills[id] / 100;
    if (value > 0 && cs === 'cyber') {
      // segmenty jak w HUD-zie
      ctx.fillStyle = palette.goldLight;
      const seg = 9;
      for (let x = 0; x < barWidth * value; x += seg) ctx.fillRect(barX + x, rowY - 6, Math.min(6, barWidth * value - x), 12);
    } else if (value > 0) {
      roundRect(ctx, barX, rowY - 5, Math.max(10, barWidth * value), 10, 5);
      ctx.fillStyle = palette.goldLight;
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = withAlpha(palette.ink, 0.7);
    ctx.font = font(500, 20);
    ctx.fillText(String(skills[id]), W - PAD, rowY);

    ctx.textBaseline = 'alphabetic';
  });

  // ---- stopka: średnia + liczniki ----
  roundRect(ctx, PAD, statsTop, 196, statsHeight, 12);
  ctx.fillStyle = withAlpha(palette.gold, 0.12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(palette.gold, 0.45);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = withAlpha(palette.gold, 0.85);
  ctx.font = font(600, 16);
  drawSpacedText(
    ctx,
    input.t('artistCard.average').toUpperCase(),
    PAD + 98,
    statsTop + 34,
    3
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.ink;
  ctx.font = font(700, 40);
  ctx.fillText(String(average), PAD + 98, statsTop + 76);

  const stats: { label: string; value: string }[] = [];
  if (typeof input.streak === 'number' && input.streak >= 0) {
    stats.push({
      label: input.t('artistCard.streak'),
      value: input.t('artistCard.streakValue', { n: input.streak }),
    });
  }
  if (typeof input.works === 'number' && input.works >= 0) {
    stats.push({ label: input.t('artistCard.works'), value: String(input.works) });
  }
  if (typeof input.friends === 'number' && input.friends >= 0) {
    stats.push({
      label: input.t('artistCard.friends'),
      value: String(input.friends),
    });
  }
  if (typeof input.daysSinceStart === 'number' && input.daysSinceStart >= 0) {
    stats.push({
      label: input.t('artistCard.days'),
      value: input.t('artistCard.daysValue', { n: input.daysSinceStart }),
    });
  }

  if (stats.length) {
    const pillsX = PAD + 196 + 18;
    const pillsWidth = W - PAD - pillsX;
    const gap = 12;
    const pillWidth = (pillsWidth - gap * (stats.length - 1)) / stats.length;

    stats.forEach((stat, index) => {
      const x = pillsX + index * (pillWidth + gap);

      roundRect(ctx, x, statsTop, pillWidth, statsHeight, 12);
      ctx.fillStyle = withAlpha(palette.gold, 0.05);
      ctx.fill();
      ctx.strokeStyle = withAlpha(palette.gold, 0.22);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = withAlpha(palette.gold, 0.7);
      ctx.font = font(600, 15);
      drawSpacedText(
        ctx,
        fitText(ctx, stat.label.toUpperCase(), pillWidth - 24),
        x + pillWidth / 2,
        statsTop + 34,
        2
      );

      ctx.textAlign = 'center';
      ctx.fillStyle = palette.ink;
      ctx.font = font(700, 26);
      ctx.fillText(
        fitText(ctx, stat.value, pillWidth - 24),
        x + pillWidth / 2,
        statsTop + 70
      );
    });
  }

  // ---- podpis ----
  ctx.textAlign = 'center';
  ctx.fillStyle = withAlpha(palette.gold, 0.35);
  ctx.font = font(600, 16);
  drawSpacedText(ctx, 'ATELIER OS', W / 2, H - 74, 8);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });

  if (!blob) throw new Error('Nie udało się zakodować karty do PNG.');
  return blob;
}
