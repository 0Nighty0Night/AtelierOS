'use client';

import { useEffect, useState } from 'react';
import type { InstallPromptEvent } from '@/components/register-service-worker';

/**
 * Widoczny przycisk „Zainstaluj aplikację”.
 *
 * Renderuje się WYŁĄCZNIE gdy przeglądarka wyemituje `beforeinstallprompt` —
 * czyli gdy wszystkie kryteria instalowalności są spełnione. Brak przycisku
 * jest więc sam w sobie sygnałem diagnostycznym: „coś blokuje instalację,
 * sprawdź `[pwa]` w konsoli”.
 *
 * Gdy użytkownik już ma apkę zainstalowaną (display-mode: standalone)
 * albo kliknął „Zainstaluj” — przycisk znika.
 */
export function PwaInstallButton() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(
    null
  );
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Już zainstalowana (aplikacja uruchomiona w trybie standalone).
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    // Możliwe, że `beforeinstallprompt` wystrzelił, zanim się podpięliśmy —
    // `RegisterServiceWorker` zapisał go na `window.__pwaInstallPrompt`.
    if (window.__pwaInstallPrompt) {
      setPromptEvent(window.__pwaInstallPrompt);
    }

    const onBefore = (event: Event) => {
      event.preventDefault();
      window.__pwaInstallPrompt = event as InstallPromptEvent;
      setPromptEvent(event as InstallPromptEvent);
    };

    const onInstalled = () => {
      window.__pwaInstallPrompt = undefined;
      setPromptEvent(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBefore);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBefore);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled || !promptEvent) return null;

  const handleClick = async () => {
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setPromptEvent(null);
        setIsInstalled(true);
      }
    } catch (error) {
      console.error('[pwa] wywołanie prompt() nie powiodło się:', error);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}
      className="fixed right-4 z-40 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium text-ink ink-shadow transition hover:bg-surface-2"
    >
      Zainstaluj aplikację
    </button>
  );
}
