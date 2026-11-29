'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Image as ImageIcon,
  MessageSquare,
  Settings,
} from 'lucide-react';

const items = [
  { href: '/stats', label: 'Statystyki', icon: BarChart3 },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/gallery', label: 'Galeria', icon: ImageIcon },
  { href: '/settings', label: 'Ustawienia', icon: Settings },
];

export function Nav() {
  const path = usePathname();

  return (
    <header className="sticky top-0 z-50">
      <div className="border-b border-line/70 bg-canvas/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/stats" className="group flex items-baseline gap-2">
            <span className="font-serif text-2xl font-medium tracking-tight text-ink transition-colors group-hover:text-primary">
              Atelier
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-muted">
              OS
            </span>
          </Link>

          <nav className="flex gap-1">
            {items.map((it) => {
              const active = path?.startsWith(it.href);
              const Icon = it.icon;
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  className={[
                    'relative flex items-center gap-2 rounded-full px-3.5 py-2 text-sm transition-all',
                    active
                      ? 'bg-surface-2 text-ink'
                      : 'text-ink-muted hover:bg-surface-2/60 hover:text-ink',
                  ].join(' ')}
                >
                  <Icon size={16} strokeWidth={1.75} />
                  <span className="hidden sm:inline">{it.label}</span>
                  {active && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-3 -bottom-px h-px"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, var(--c-primary), var(--c-accent), transparent)',
                      }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
