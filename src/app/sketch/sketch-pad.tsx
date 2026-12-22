'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, Eraser, ImageUp, Pencil, Trash2, Undo2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { dailyPrompt, dayNumber, promptDate } from '@/lib/daily-prompt';
import { clearGuestSketch, loadGuestSketch, storeGuestSketch } from '@/lib/guest-sketch';
import { saveGalleryImage } from '@/lib/community-client';
import { GALLERY_NAME_MAX_CHARS } from '@/lib/constants';

const W = 1200;
const H = 1500;
const PAPER = '#ffffff';
const INK = '#1c1c1c';
const SIZES = [3, 8, 20] as const;

type Stroke = { erase: boolean; size: number; points: [number, number, number][] };
/** A step is either a pencil stroke or a whole image (photo, restored sketch, blank page). */
type Step = { stroke: Stroke } | { image: HTMLImageElement | null };

function segment(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  from: [number, number, number],
  to: [number, number, number]
) {
  ctx.strokeStyle = s.erase ? PAPER : INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Pen pressure changes the line; a mouse reports a constant 0.5.
  ctx.lineWidth = s.size * (s.erase ? 3 : 0.5 + to[2]);
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
  ctx.stroke();
}

function paint(canvas: HTMLCanvasElement, steps: Step[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  for (const step of steps) {
    if ('image' in step) {
      ctx.fillRect(0, 0, W, H);
      const img = step.image;
      if (img) {
        const k = Math.min(W / img.width, H / img.height);
        ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
      }
    } else {
      const { points } = step.stroke;
      // A single point is a dot.
      segment(ctx, step.stroke, points[0]!, points[0]!);
      for (let i = 1; i < points.length; i++) segment(ctx, step.stroke, points[i - 1]!, points[i]!);
    }
  }
}

function readImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function SketchPad() {
  const { t, language } = useI18n();
  const { user, loading } = useSession();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const steps = useRef<Step[]>([]);
  const active = useRef<{ id: number; stroke: Stroke } | null>(null);
  const [count, setCount] = useState(0);
  const [hasWork, setHasWork] = useState(false);
  const [erase, setErase] = useState(false);
  const [size, setSize] = useState<number>(SIZES[1]);
  const [day, setDay] = useState<number>();
  const [storageFailed, setStorageFailed] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed' | 'badFile'>('idle');

  const prompt = day === undefined ? null : dailyPrompt(new Date(day * 86400000), language);

  const persist = useCallback(
    (work: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setHasWork(work);
      if (!work) return clearGuestSketch();
      const today = dayNumber(new Date());
      setStorageFailed(
        !storeGuestSketch({
          dataUrl: canvas.toDataURL('image/jpeg', 0.85),
          date: promptDate(today),
          subject: dailyPrompt(new Date(today * 86400000), language).subject,
        })
      );
    },
    [language]
  );

  const push = useCallback((step: Step) => {
    steps.current.push(step);
    setCount(steps.current.length);
    setStatus('idle');
  }, []);

  const redraw = () => canvasRef.current && paint(canvasRef.current, steps.current);
  const isBlank = () => {
    const last = steps.current[steps.current.length - 1];
    return !last || ('image' in last && !last.image);
  };

  useEffect(() => {
    setDay(dayNumber(new Date()));
    redraw();
    const stored = loadGuestSketch();
    if (!stored) return;
    let cancelled = false;
    readImage(stored.dataUrl).then((image) => {
      // Do not overwrite anything drawn while the image was loading.
      if (cancelled || steps.current.length) return;
      steps.current = [{ image }];
      redraw();
      setCount(1);
      setHasWork(true);
    }, clearGuestSketch);
    return () => {
      cancelled = true;
    };
  }, []);

  function point(e: React.PointerEvent): [number, number, number] {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * W,
      ((e.clientY - rect.top) / rect.height) * H,
      e.pressure || 0.5,
    ];
  }

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (active.current || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const stroke: Stroke = { erase, size, points: [point(e)] };
    active.current = { id: e.pointerId, stroke };
    const ctx = e.currentTarget.getContext('2d');
    if (ctx) segment(ctx, stroke, stroke.points[0]!, stroke.points[0]!);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    const next = point(e);
    const prev = a.stroke.points[a.stroke.points.length - 1]!;
    a.stroke.points.push(next);
    const ctx = e.currentTarget.getContext('2d');
    if (ctx) segment(ctx, a.stroke, prev, next);
  }

  function up(e: React.PointerEvent) {
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    active.current = null;
    // Erasing an empty page is not a drawing.
    if (a.stroke.erase && isBlank()) return redraw();
    push({ stroke: a.stroke });
    persist(true);
  }

  function undo() {
    steps.current.pop();
    setCount(steps.current.length);
    setStatus('idle');
    redraw();
    persist(!isBlank());
  }

  // Clearing is a step too, so "undo" brings the drawing back.
  function clear() {
    push({ image: null });
    redraw();
    persist(false);
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const image = await readImage(url);
      push({ image });
      redraw();
      persist(true);
    } catch {
      setStatus('badFile');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `atelier-os-${promptDate(dayNumber(new Date()))}.png`;
    a.click();
  }

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas || !prompt) return;
    setStatus('saving');
    const saved = await saveGalleryImage({
      name: `${prompt.subject} · ${promptDate(dayNumber(new Date()))}`.slice(0, GALLERY_NAME_MAX_CHARS),
      dataUrl: canvas.toDataURL('image/jpeg', 0.85),
    });
    if (saved) clearGuestSketch();
    setStatus(saved ? 'saved' : 'failed');
  }

  const tool = 'grid size-10 sm:size-11 place-items-center rounded-full border border-line transition-colors';
  const on = 'bg-ink text-canvas';
  const off = 'hover:bg-surface-2';

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-10 text-ink">
      <header className="space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[.18em] text-accent">{t('sketch.label')}</p>
        <h1 className="font-serif text-4xl font-medium leading-tight tracking-tight text-balance sm:text-5xl">
          {prompt?.subject ?? '\u00a0'}
        </h1>
        <p className="font-serif text-lg italic text-ink-muted">{prompt?.twist ?? '\u00a0'}</p>
      </header>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="toolbar" aria-label={t('sketch.tools')}>
        <button type="button" className={`${tool} ${!erase ? on : off}`} aria-pressed={!erase} aria-label={t('sketch.pencil')} title={t('sketch.pencil')} onClick={() => setErase(false)}>
          <Pencil size={18} aria-hidden />
        </button>
        <button type="button" className={`${tool} ${erase ? on : off}`} aria-pressed={erase} aria-label={t('sketch.eraser')} title={t('sketch.eraser')} onClick={() => setErase(true)}>
          <Eraser size={18} aria-hidden />
        </button>
        <span aria-hidden className="mx-0.5 h-6 w-px bg-line sm:mx-1" />
        {SIZES.map((s, i) => (
          <button key={s} type="button" className={`${tool} ${size === s ? on : off}`} aria-pressed={size === s} aria-label={`${t('sketch.size')} ${i + 1}`} onClick={() => setSize(s)}>
            <span aria-hidden className="rounded-full bg-current" style={{ width: 4 + i * 5, height: 4 + i * 5 }} />
          </button>
        ))}
        <span aria-hidden className="mx-0.5 h-6 w-px bg-line sm:mx-1" />
        <button type="button" className={`${tool} ${off} disabled:opacity-35`} disabled={!count} aria-label={t('sketch.undo')} title={t('sketch.undo')} onClick={undo}>
          <Undo2 size={18} aria-hidden />
        </button>
        <button type="button" className={`${tool} ${off} disabled:opacity-35`} disabled={!hasWork} aria-label={t('sketch.clear')} title={t('sketch.clear')} onClick={clear}>
          <Trash2 size={18} aria-hidden />
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        aria-label={t('sketch.canvas')}
        className="mx-auto block aspect-[4/5] w-full sm:max-w-[max(22rem,calc((100svh_-_18rem)*0.8))] touch-none select-none rounded-xl border border-line bg-white"
        style={{ cursor: 'crosshair', WebkitTouchCallout: 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {!loading && user && status !== 'saved' && (
          <button type="button" onClick={save} disabled={!hasWork || status === 'saving'} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm text-canvas disabled:opacity-40">
            {t(status === 'saving' ? 'sketch.saving' : 'sketch.save')}
          </button>
        )}
        {!loading && !user && hasWork && (
          <Link href="/register?next=/sketch" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm text-canvas">
            {t('sketch.keep')} <ArrowRight size={16} aria-hidden />
          </Link>
        )}
        <button type="button" onClick={download} disabled={!hasWork} className="inline-flex min-h-11 items-center gap-2 text-sm hover:underline disabled:opacity-40">
          <Download size={16} aria-hidden /> {t('sketch.download')}
        </button>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm hover:underline focus-within:underline">
          <ImageUp size={16} aria-hidden /> {t('sketch.photo')}
          <input type="file" accept="image/*" className="sr-only" onChange={upload} />
        </label>
      </div>

      <p role="status" className="text-sm text-ink-muted">
        {status === 'saved' ? (
          <Link href="/gallery" className="text-ink underline underline-offset-4">{t('sketch.saved')}</Link>
        ) : status === 'failed' ? (
          t('sketch.saveFailed')
        ) : status === 'badFile' ? (
          t('sketch.badFile')
        ) : storageFailed ? (
          t('sketch.noStorage')
        ) : (
          t(user ? 'sketch.noteMember' : 'sketch.noteGuest')
        )}
      </p>
    </div>
  );
}
