'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCw, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import {
  CROP_ASPECTS,
  CropAspect,
  Rect,
  cropRect,
  rotatedSize,
} from '@/lib/crop';

/**
 * „Przygotuj zdjęcie” (backlog #41): obrót o 90°, kadr (oryginał / 1:1 /
 * 4:5) przesuwany przeciągnięciem, wynik jako JPEG. Sam <canvas>, bez
 * zależności. Kompresja do docelowego rozmiaru dzieje się dalej, przy
 * wysyłce (`fileToResizedDataUrl`). Orientację EXIF przeglądarki stosują
 * same przy dekodowaniu <img>.
 */
export function ImageEditor({
  src,
  onApply,
  onCancel,
}: {
  src: string;
  onApply: (blob: Blob) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState(0);
  const [aspect, setAspect] = useState<CropAspect>('free');
  const [focus, setFocus] = useState({ x: 0.5, y: 0.5 });
  const [busy, setBusy] = useState(false);
  // Skala podglądu i kadr w pikselach źródła — potrzebne przy przeciąganiu.
  const view = useRef<{ scale: number; crop: Rect; w: number; h: number } | null>(null);
  const drag = useRef<{ px: number; py: number; crop: Rect } | null>(null);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setImg(image);
    image.src = src;
  }, [src]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  /** Obraz po obrocie, w pełnej rozdzielczości. */
  function rotated(image: HTMLImageElement): HTMLCanvasElement {
    const { w, h } = rotatedSize(image.naturalWidth, image.naturalHeight, rotation);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.translate(w / 2, h / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
    return c;
  }

  // Podgląd: obraz + przyciemnienie poza kadrem + ołówkowa ramka.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    const source = rotated(img);
    const box = canvas.parentElement!.clientWidth;
    const maxH = Math.min(window.innerHeight * 0.55, 560);
    const scale = Math.min(box / source.width, maxH / source.height, 1);
    canvas.width = Math.round(source.width * scale);
    canvas.height = Math.round(source.height * scale);
    const crop = cropRect(source.width, source.height, CROP_ASPECTS[aspect], focus.x, focus.y);
    view.current = { scale, crop, w: source.width, h: source.height };

    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (CROP_ASPECTS[aspect]) {
      const [x, y, w, h] = [crop.x, crop.y, crop.w, crop.h].map((v) => v * scale);
      ctx.fillStyle = 'rgba(13, 12, 11, 0.55)';
      ctx.fillRect(0, 0, canvas.width, y);
      ctx.fillRect(0, y + h, canvas.width, canvas.height - y - h);
      ctx.fillRect(0, y, x, h);
      ctx.fillRect(x + w, y, canvas.width - x - w, h);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#fbf8f1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `rotated` zależy tylko od `rotation`
  }, [img, rotation, aspect, focus]);

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!view.current || !CROP_ASPECTS[aspect]) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, crop: view.current.crop };
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    const v = view.current;
    if (!d || !v) return;
    const slackX = v.w - d.crop.w;
    const slackY = v.h - d.crop.h;
    const x = d.crop.x + (e.clientX - d.px) / v.scale;
    const y = d.crop.y + (e.clientY - d.py) / v.scale;
    setFocus({
      x: slackX > 0 ? x / slackX : 0.5,
      y: slackY > 0 ? y / slackY : 0.5,
    });
  }

  async function apply() {
    if (!img) return;
    setBusy(true);
    const source = rotated(img);
    const crop = cropRect(source.width, source.height, CROP_ASPECTS[aspect], focus.x, focus.y);
    const out = document.createElement('canvas');
    out.width = crop.w;
    out.height = crop.h;
    out.getContext('2d')!.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/jpeg', 0.92));
    setBusy(false);
    if (blob) onApply(blob);
  }

  const chip = (active: boolean) =>
    [
      'rounded-full border px-3 py-1 text-xs transition',
      active
        ? 'border-primary/60 bg-primary/10 text-ink'
        : 'border-line text-ink-muted hover:text-ink',
    ].join(' ');

  // Portal: rodzic (formularz czatu) ma backdrop-filter, który zamyka
  // `position: fixed` w swoim pudełku.
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-canvas/80 p-3 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-editor-title"
        onClick={(e) => e.stopPropagation()}
        className="paper-section w-full max-w-lg space-y-4 rounded-3xl border border-line bg-surface p-4 ink-shadow-lg sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <p id="image-editor-title" className="eyebrow">
            {t('crop.title')}
          </p>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('crop.cancel')}
            className="rounded-full p-1.5 text-ink-muted transition hover:text-ink"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        <div className="flex justify-center rounded-2xl bg-canvas/60 p-2">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            className={[
              'max-w-full touch-none select-none',
              CROP_ASPECTS[aspect] ? 'cursor-move' : '',
            ].join(' ')}
          />
        </div>
        {CROP_ASPECTS[aspect] && (
          <p className="text-center text-[11px] text-ink-muted">{t('crop.dragHint')}</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink transition hover:border-primary/40"
          >
            <RotateCw size={13} strokeWidth={1.75} />
            {t('crop.rotate')}
          </button>
          <span className="mx-1 h-4 w-px bg-line" aria-hidden />
          <div role="group" aria-label={t('crop.aspect')} className="flex gap-1.5">
            {(Object.keys(CROP_ASPECTS) as CropAspect[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={aspect === key}
                onClick={() => {
                  setAspect(key);
                  setFocus({ x: 0.5, y: 0.5 });
                }}
                className={chip(aspect === key)}
              >
                {t(`crop.${key}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="hairline" />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-4 py-2 text-sm text-ink-muted transition hover:text-ink"
          >
            {t('crop.cancel')}
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!img || busy}
            autoFocus
            className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {t('crop.apply')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
