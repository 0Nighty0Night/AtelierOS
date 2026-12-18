'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface Item {
  id: string;
  message: string;
  level: 'info' | 'success' | 'warning';
}

const TONE: Record<Item['level'], string> = {
  info: 'border-primary/40 bg-primary/10',
  success: 'border-primary/40 bg-primary/15',
  warning: 'border-accent/50 bg-accent/10',
};

/** Ogłoszenia od administratora nad treścią strony. Zamknięcie pamiętane w sessionStorage. */
export function AnnouncementBar() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let off = false;
    fetch('/api/announcements')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: Item[] }) => {
        if (off) return;
        let hidden: string[] = [];
        try {
          hidden = JSON.parse(sessionStorage.getItem('atelier-ann-hidden') ?? '[]');
        } catch {}
        setItems((d.items ?? []).filter((i) => !hidden.includes(i.id)));
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  if (items.length === 0) return null;

  function hide(id: string) {
    setItems((cur) => cur.filter((i) => i.id !== id));
    try {
      const h = JSON.parse(sessionStorage.getItem('atelier-ann-hidden') ?? '[]');
      sessionStorage.setItem('atelier-ann-hidden', JSON.stringify([...h, id]));
    } catch {}
  }

  return (
    <div className="mb-4 space-y-2">
      {items.map((i) => (
        <div
          key={i.id}
          role="status"
          className={`flex items-start gap-3 rounded-2xl border px-4 py-2.5 text-sm text-ink ${TONE[i.level]}`}
        >
          <p className="min-w-0 flex-1 leading-snug">{i.message}</p>
          <button
            type="button"
            onClick={() => hide(i.id)}
            aria-label="×"
            className="shrink-0 rounded-full p-1 text-ink-muted hover:text-ink"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
