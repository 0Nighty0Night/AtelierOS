'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';
import {
  PENCIL_CURSOR_EVENT,
  PENCIL_CURSOR_KEY,
  pencilCursorActive,
} from '@/lib/cursor';

function readEnabled(): boolean {
  try {
    return localStorage.getItem(PENCIL_CURSOR_KEY) === '1';
  } catch {
    return false;
  }
}

/** Nakładka: ustawia `data-cursor="pencil"` na <html>; styl w globals.css. */
export function PencilCursor() {
  useEffect(() => {
    const apply = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const on = pencilCursorActive({ enabled: readEnabled(), coarsePointer: coarse });
      if (on) document.documentElement.dataset.cursor = 'pencil';
      else delete document.documentElement.dataset.cursor;
    };
    apply();
    window.addEventListener(PENCIL_CURSOR_EVENT, apply);
    return () => window.removeEventListener(PENCIL_CURSOR_EVENT, apply);
  }, []);
  return null;
}

/** Przełącznik do Ustawień → Wygląd. */
export function PencilCursorToggle() {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(readEnabled());
  }, []);

  function toggle(next: boolean) {
    setOn(next);
    try {
      localStorage.setItem(PENCIL_CURSOR_KEY, next ? '1' : '0');
    } catch {
      /* brak localStorage — przełącznik działa do końca sesji strony */
    }
    window.dispatchEvent(new Event(PENCIL_CURSOR_EVENT));
  }

  return (
    <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-ink">
      <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} className="mt-1" />
      <span>
        {t('settings.cursorPencil')}
        <span className="block text-xs text-ink-muted">{t('settings.cursorPencilHint')}</span>
      </span>
    </label>
  );
}
