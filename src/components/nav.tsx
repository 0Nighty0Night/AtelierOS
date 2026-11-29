'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, MessageSquare, Image as ImageIcon, Settings } from 'lucide-react';

const items = [
  { href: '/stats', label: 'Statystyki', icon: BarChart3 },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/gallery', label: 'Galeria', icon: ImageIcon },
  { href: '/settings', label: 'Ustawienia', icon: Settings },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur sticky top-0 z-50">
      <div className="mx-auto max-w-5xl px-4">
        <div className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm text-emerald-400">ATELIER OS</span>
            <span className="hidden sm:inline text-xs text-zinc-500">v1.0</span>
          </div>
          <div className="flex gap-1">
            {items.map((it) => {
              const active = path?.startsWith(it.href);
              const Icon = it.icon;
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition ${
                    active
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <Icon size={16} />
                  <span className="hidden sm:inline">{it.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
