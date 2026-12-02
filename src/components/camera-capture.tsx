'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCw, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

/**
 * Fullscreen, in-app camera. Celowo NIE korzystamy z `<input type="file"
 * capture="environment">` — to odpala systemową aplikację aparatu i wyrzuca
 * użytkownika z aplikacji, po czym wraca z gotowym file. Tutaj zostajemy
 * w przeglądarce: getUserMedia → canvas → dataURL, więc flow jest płynny
 * i działa identycznie na desktopie (webcam) i mobile.
 */
export function CameraCapture({
  onCapture,
  onClose,
  initialFacing = 'environment',
}: {
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
  initialFacing?: 'user' | 'environment';
}) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>(initialFacing);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError(t('chat.cameraNotSupported'));
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (!cancelled) setError(t('chat.cameraError'));
      }
    }

    start();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [facing, t]);

  // Zatrzymanie strumienia, gdy przechodzimy do podglądu zdjęcia — nie
  // chcemy trzymać włączonej kamery, gdy user decyduje się użyć/odrzucić.
  useEffect(() => {
    if (preview && videoRef.current?.srcObject) {
      const s = videoRef.current.srcObject as MediaStream;
      s.getTracks().forEach((tr) => tr.stop());
      videoRef.current.srcObject = null;
    }
  }, [preview]);

  function capture() {
    const v = videoRef.current;
    if (!v) return;
    const w = v.videoWidth;
    const h = v.videoHeight;
    if (!w || !h) return;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, w, h);
    setPreview(canvas.toDataURL('image/jpeg', 0.85));
  }

  function retake() {
    setPreview(null);
    setError(null);
    // `facing` bez zmian → efekt użyje ponownie getUserMedia.
  }

  function confirm() {
    if (!preview) return;
    onCapture(preview);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black">
      <button
        type="button"
        onClick={onClose}
        aria-label={t('common.close')}
        className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white backdrop-blur transition hover:bg-black/80"
      >
        <X size={18} strokeWidth={2} />
      </button>

      {error ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-white">
          {error}
        </div>
      ) : preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="flex-1 object-contain" />
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="flex-1 object-contain"
        />
      )}

      <div className="flex items-center justify-center gap-6 px-6 pb-8 pt-4">
        {preview ? (
          <>
            <button
              type="button"
              onClick={retake}
              className="rounded-full border border-white/40 px-5 py-2 text-sm text-white transition hover:bg-white/10"
            >
              {t('chat.retake')}
            </button>
            <button
              type="button"
              onClick={confirm}
              className="rounded-full bg-white px-5 py-2 text-sm font-medium text-black transition hover:opacity-90"
            >
              {t('chat.usePhoto')}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                setFacing((f) => (f === 'user' ? 'environment' : 'user'))
              }
              aria-label={t('chat.retake')}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 text-white transition hover:bg-white/10"
            >
              <RotateCw size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={capture}
              aria-label={t('chat.capture')}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black transition hover:opacity-90"
            >
              <Camera size={24} strokeWidth={2} />
            </button>
            {/* Placeholder, żeby przycisk aparatu był idealnie wyśrodkowany. */}
            <div className="h-10 w-10" aria-hidden />
          </>
        )}
      </div>
    </div>
  );
}
