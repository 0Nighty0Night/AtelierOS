/**
 * Karta kolekcjonerska pracy (backlog #21) — PNG 1080×1350 (4:5,
 * Instagram/Story) rysowany na <canvas> w przeglądarce. Bez zależności;
 * pomocniki rysujące dzielimy z kartą artysty (`artist-card-image.ts`).
 *
 * Moduł jest bezpieczny w SSR i w testach: `document` używamy tylko
 * wewnątrz `createWorkCardImage`.
 */

import { VERSION } from '@/components/atoms/season-stamp';
import {
  drawSpacedText,
  loadImage,
  roundRect,
  wrapText,
} from '@/lib/artist-card-image';
import { REACTION_GLYPHS, REACTION_KINDS, type ReactionState } from '@/lib/reactions';

export const WORK_CARD_WIDTH = 1080;
export const WORK_CARD_HEIGHT = 1350;

// Paleta papieru „Atelier” — karta wygląda tak samo niezależnie od motywu.
const PAPER = '#f4efe5';
const CARD = '#fbf8f1';
const MAT = '#efe8db';
const INK = '#1f1914';
const INK_MUTED = '#8a7f73';
const PRIMARY = '#7d5a34';
const LINE = 'rgba(21, 17, 13, 0.14)';

export interface WorkCardMetaInput {
  caption: string | null;
  authorName: string | null;
  createdAt: string;
  language: 'pl' | 'en';
}

export interface WorkCardMeta {
  title: string;
  author: string;
  date: string;
  /** Stopka jak `<SeasonStamp>`: `01 · 1.3 · 2026` (rok publikacji pracy). */
  stamp: string;
  fileName: string;
}

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** Czyste metadane karty — bez canvasa, testowane w vitest. */
export function workCardMeta(input: WorkCardMetaInput): WorkCardMeta {
  const pl = input.language === 'pl';
  const created = new Date(input.createdAt);
  const valid = Number.isFinite(created.getTime());
  const year = valid ? created.getFullYear() : new Date().getFullYear();
  const author = input.authorName?.trim() || (pl ? 'Artysta' : 'Artist');
  const title = input.caption?.trim() || (pl ? 'Bez tytułu' : 'Untitled');
  const date = valid
    ? created.toLocaleDateString(pl ? 'pl-PL' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';
  const day = valid ? created.toISOString().slice(0, 10).replace(/-/g, '') : '';

  return {
    title,
    author,
    date,
    stamp: `01 · ${VERSION} · ${year}`,
    fileName: `atelier-os-praca-${slug(author) || 'artysta'}${day ? `-${day}` : ''}.png`,
  };
}

/** Rodzina fontu z CSS var (next/font nadaje własne nazwy; zmienne są na <body>). */
function cssFont(varName: string, fallback: string): string {
  const value = getComputedStyle(document.body)
    .getPropertyValue(varName)
    .trim();
  return value ? `${value}, ${fallback}` : fallback;
}

function drawContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

export interface PeerScore {
  /** Średnia z 6 wymiarów, skala 1–10 (widok `community_work_scores`). */
  total: number;
  raters: number;
}

export interface WorkCardImageInput extends WorkCardMetaInput {
  imageDataUrl: string;
  reactions?: ReactionState;
  /** Ocena ludzi z krytyki Community — rysuje pieczątkę „nie AI”. */
  peer?: PeerScore;
}

/** Teksty pieczątki Community — czyste, testowane w vitest. */
export function peerStampText(peer: PeerScore, language: 'pl' | 'en') {
  const pl = language === 'pl';
  const score = peer.total.toFixed(1);
  return {
    top: 'ATELIER OS · COMMUNITY',
    bottom: pl ? 'OCENA LUDZI · NIE AI' : 'RATED BY PEOPLE · NOT AI',
    score: pl ? score.replace('.', ',') : score,
    raters: `${pl ? 'OCEN' : 'RATINGS'}: ${peer.raters}`,
  };
}

/** Tekst po łuku okręgu: górny czytany zgodnie ze wskazówkami, dolny — przeciwnie. */
function arcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  r: number,
  top: boolean,
  spacing: number
): void {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width + spacing);
  const span = widths.reduce((a, b) => a + b, 0) / r;
  let a = top ? -Math.PI / 2 - span / 2 : Math.PI / 2 + span / 2;
  chars.forEach((c, i) => {
    const step = widths[i] / r;
    const mid = top ? a + step / 2 : a - step / 2;
    ctx.save();
    ctx.translate(cx + r * Math.cos(mid), cy + r * Math.sin(mid));
    ctx.rotate(top ? mid + Math.PI / 2 : mid - Math.PI / 2);
    ctx.fillText(c, 0, 0);
    ctx.restore();
    a = top ? a + step : a - step;
  });
}

/** Okrągła pieczątka „Atelier OS Community” — dowód, że wynik dali ludzie. */
function drawPeerStamp(
  ctx: CanvasRenderingContext2D,
  peer: PeerScore,
  language: 'pl' | 'en',
  cx: number,
  cy: number,
  fonts: { serif: string; mono: string }
): void {
  const text = peerStampText(peer, language);
  const R = 132;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(251, 248, 241, 0.94)';
  ctx.fill();
  ctx.strokeStyle = PRIMARY;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R - 14, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R - 50, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = PRIMARY;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 17px ${fonts.mono}`;
  arcText(ctx, text.top, 0, 0, R - 32, true, 3);
  arcText(ctx, text.bottom, 0, 0, R - 32, false, 3);

  ctx.font = `600 64px ${fonts.serif}`;
  ctx.fillText(text.score, 0, -8);
  ctx.font = `500 15px ${fonts.mono}`;
  ctx.fillText(`/ 10 · ${text.raters}`, 0, 38);
  ctx.restore();
}

export async function createWorkCardImage(
  input: WorkCardImageInput
): Promise<{ blob: Blob; fileName: string }> {
  if (typeof document === 'undefined') {
    throw new Error('Kartę PNG można wyrenderować tylko w przeglądarce.');
  }
  // Bez tego canvas narysuje tekst fontem zastępczym.
  await document.fonts.ready;

  const meta = workCardMeta(input);
  const serif = cssFont('--font-cormorant', 'Georgia, serif');
  const mono = cssFont('--font-geist-mono', 'ui-monospace, monospace');
  const sans = cssFont('--font-geist-sans', 'system-ui, sans-serif');

  const W = WORK_CARD_WIDTH;
  const H = WORK_CARD_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D niedostępny.');

  // Papier + karta (asymetryczne promienie jak .card-atelier są tu
  // przybliżone jednym promieniem — przy 1080 px różnicy nie widać).
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 36, 36, W - 72, H - 72, 32);
  ctx.fillStyle = CARD;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  const X = 96;
  const innerW = W - X * 2;

  // Nagłówek: eyebrow + data.
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 22px ${mono}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillRect(X, 102, 40, 2);
  ctx.textAlign = 'left';
  ctx.fillText(
    (input.language === 'pl' ? 'ATELIER OS · PRACA' : 'ATELIER OS · WORK'),
    X + 56,
    110
  );
  ctx.textAlign = 'right';
  ctx.fillText(meta.date.toUpperCase(), X + innerW, 110);

  // Praca na passe-partout — „contain”, żeby nie przyciąć rysunku.
  const frameY = 150;
  const frameH = 820;
  ctx.fillStyle = MAT;
  ctx.fillRect(X, frameY, innerW, frameH);
  const img = await loadImage(input.imageDataUrl);
  if (img) drawContain(ctx, img, X + 24, frameY + 24, innerW - 48, frameH - 48);
  // Pieczątka zachodzi na róg passe-partout, jak przybita ręcznie.
  if (input.peer && input.peer.raters > 0) {
    drawPeerStamp(ctx, input.peer, input.language, X + innerW - 96, frameY + frameH - 70, {
      serif,
      mono,
    });
    ctx.textBaseline = 'alphabetic';
  }

  // Tytuł (podpis pracy) — serif kursywą, max 2 wiersze.
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.font = `italic 500 60px ${serif}`;
  const titleLines = wrapText(ctx, `„${meta.title}”`, innerW, 2);
  let y = frameY + frameH + 84;
  for (const line of titleLines) {
    ctx.fillText(line, X, y);
    y += 66;
  }

  // Autor + pieczątki w jednym wierszu.
  ctx.fillStyle = PRIMARY;
  ctx.font = `500 30px ${sans}`;
  ctx.fillText(`— ${meta.author}`, X, y + 4);
  // Pieczątki tylko te, które ktoś przybił — same zera nic nie mówią.
  const stamps = REACTION_KINDS.filter((k) => (input.reactions?.counts[k] ?? 0) > 0)
    .map((k) => `${REACTION_GLYPHS[k]} ${input.reactions!.counts[k]}`)
    .join('   ');
  if (stamps) {
    ctx.textAlign = 'right';
    ctx.fillStyle = INK_MUTED;
    ctx.font = `500 30px ${serif}`;
    ctx.fillText(stamps, X + innerW, y + 4);
  }

  // Ornament: linia · linia.
  const oy = H - 120;
  ctx.fillStyle = LINE;
  ctx.fillRect(X, oy, innerW / 2 - 30, 2);
  ctx.fillRect(W / 2 + 30, oy, innerW / 2 - 30, 2);
  ctx.fillStyle = INK_MUTED;
  ctx.textAlign = 'center';
  ctx.font = `500 34px ${serif}`;
  ctx.fillText('·', W / 2, oy + 10);

  // Stopka redakcyjna.
  ctx.font = `500 20px ${mono}`;
  drawSpacedText(ctx, meta.stamp, W / 2, H - 72, 6);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) throw new Error('Nie udało się zapisać karty.');
  return { blob, fileName: meta.fileName };
}
