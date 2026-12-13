/** Pieczątka „Atelier OS Community” — dowód, że ocenili ludzie, nie AI. */
const PRIMARY = '#7d5a34';

export interface PeerScore {
  /** Średnia z 6 wymiarów, skala 1–10 (widok `community_work_scores`). */
  total: number;
  raters: number;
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
export function drawPeerStamp(
  ctx: CanvasRenderingContext2D,
  peer: PeerScore,
  language: 'pl' | 'en',
  cx: number,
  cy: number,
  R: number,
  fonts: { serif: string; mono: string }
): void {
  const text = peerStampText(peer, language);
  const k = R / 132;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(251, 248, 241, 0.94)';
  ctx.fill();
  ctx.strokeStyle = PRIMARY;
  ctx.lineWidth = 5 * k;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R - 14 * k, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R - 50 * k, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = PRIMARY;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${17 * k}px ${fonts.mono}`;
  arcText(ctx, text.top, 0, 0, R - 32 * k, true, 3 * k);
  arcText(ctx, text.bottom, 0, 0, R - 32 * k, false, 3 * k);

  ctx.font = `600 ${64 * k}px ${fonts.serif}`;
  ctx.fillText(text.score, 0, -8 * k);
  ctx.font = `500 ${15 * k}px ${fonts.mono}`;
  ctx.fillText(`/ 10 · ${text.raters}`, 0, 38 * k);
  ctx.restore();
}
