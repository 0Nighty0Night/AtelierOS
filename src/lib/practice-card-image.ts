/**
 * Karta praktyki — PNG 1080×1920 (Story/TikTok): seria, godziny i „rok w kratkach”.
 * Canvas w przeglądarce, bez zależności; paleta papieru jak karta pracy.
 */
import { VERSION } from '@/components/atoms/season-stamp';
import { roundRect } from '@/lib/artist-card-image';
import { buildYearGrid } from '@/lib/practice-heatmap';

const PAPER = '#f4efe5';
const CARD = '#fbf8f1';
const INK = '#1f1914';
const INK_MUTED = '#8a7f73';
const PRIMARY = '#7d5a34';
const LINE = 'rgba(21, 17, 13, 0.14)';
const LEVELS = [0.08, 0.3, 0.5, 0.75, 1];

export interface PracticeCardInput {
  sessions: { date: string; minutes: number }[];
  today: string; // YYYY-MM-DD
  streak: number;
  best: number;
  language: 'pl' | 'en';
}

/** Czyste liczby karty — bez canvasa, testowane w vitest. */
export function practiceCardStats(i: Pick<PracticeCardInput, 'sessions' | 'today'>) {
  const cells = buildYearGrid(i.sessions, i.today).flat().filter((c) => !c.future);
  const minutes = cells.reduce((s, c) => s + c.minutes, 0);
  return { days: cells.filter((c) => c.minutes > 0).length, hours: Math.round(minutes / 6) / 10 };
}

const font = (v: string, fb: string) => {
  const x = getComputedStyle(document.body).getPropertyValue(v).trim();
  return x ? `${x}, ${fb}` : fb;
};

export async function createPracticeCardImage(
  input: PracticeCardInput
): Promise<{ blob: Blob; fileName: string }> {
  if (typeof document === 'undefined') throw new Error('Karta tylko w przeglądarce.');
  await document.fonts.ready;
  const pl = input.language === 'pl';
  const serif = font('--font-cormorant', 'Georgia, serif');
  const mono = font('--font-geist-mono', 'ui-monospace, monospace');
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D niedostępny.');

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 48, 48, W - 96, H - 96, 40);
  ctx.fillStyle = CARD;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 28px ${mono}`;
  ctx.fillText(pl ? 'ATELIER OS · PRAKTYKA' : 'ATELIER OS · PRACTICE', W / 2, 160);

  // Wielka liczba serii.
  ctx.fillStyle = INK;
  ctx.font = `500 420px ${serif}`;
  ctx.fillText(String(input.streak), W / 2, 640);
  ctx.fillStyle = PRIMARY;
  ctx.font = `italic 500 64px ${serif}`;
  ctx.fillText(
    pl ? (input.streak === 1 ? 'dzień z rzędu' : 'dni z rzędu') : input.streak === 1 ? 'day in a row' : 'days in a row',
    W / 2,
    740
  );

  const { days, hours } = practiceCardStats(input);
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 32px ${mono}`;
  ctx.fillText(
    pl
      ? `REKORD ${input.best} · ${days} DNI · ${hours} H W ROKU`
      : `BEST ${input.best} · ${days} DAYS · ${hours} H THIS YEAR`,
    W / 2,
    850
  );

  // Rok w kratkach: 53 kolumny × 7 wierszy.
  const weeks = buildYearGrid(input.sessions, input.today);
  const cell = 15;
  const gap = 3;
  const gx = (W - (53 * (cell + gap) - gap)) / 2;
  const gy = 960;
  weeks.forEach((col, x) =>
    col.forEach((c, y) => {
      if (c.future) return;
      ctx.globalAlpha = LEVELS[c.level];
      ctx.fillStyle = PRIMARY;
      roundRect(ctx, gx + x * (cell + gap), gy + y * (cell + gap), cell, cell, 3);
      ctx.fill();
    })
  );
  ctx.globalAlpha = 1;

  ctx.fillStyle = INK;
  ctx.font = `italic 500 72px ${serif}`;
  ctx.fillText(pl ? 'Rysuję po trochu. Codziennie.' : 'A little drawing. Every day.', W / 2, 1380);
  ctx.fillStyle = INK_MUTED;
  ctx.font = `500 28px ${mono}`;
  ctx.fillText(`atelieros.dev · 01 · ${VERSION} · ${input.today.slice(0, 4)}`, W / 2, H - 120);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Nie udało się zapisać PNG.');
  return { blob, fileName: `atelier-os-seria-${input.today.replace(/-/g, '')}.png` };
}
