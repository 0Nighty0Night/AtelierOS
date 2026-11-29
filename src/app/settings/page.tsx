'use client';

import { useEffect, useState } from 'react';
import { Check, Palette, Wand2 } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { CUSTOM_THEME_ID, ThemeMode } from '@/lib/themes';

const KEY_STORAGE = 'atelier-os:api-key';
const MODEL_STORAGE = 'atelier-os:model';

export default function SettingsPage() {
  const { theme, themes, custom, setTheme, updateCustom } = useTheme();
  const [key, setKey] = useState('');
  const [model, setModel] = useState('gemini-2.5-flash');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setKey(localStorage.getItem(KEY_STORAGE) ?? '');
    setModel(localStorage.getItem(MODEL_STORAGE) ?? 'gemini-2.5-flash');
  }, []);

  function save() {
    localStorage.setItem(KEY_STORAGE, key);
    localStorage.setItem(MODEL_STORAGE, model);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const customActive = theme.id === CUSTOM_THEME_ID;

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          Moduł · 04
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          Ustawienia
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          Motyw wizualny i konfiguracja modelu. Klucz API trzymany jest lokalnie
          w przeglądarce (tylko prototyp).
        </p>
      </header>

      <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Palette size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">Motyw</h2>
        </div>
        <p className="text-sm text-ink-muted">
          Wybierz paletę. Motyw steruje jasnością interfejsu, kolorem wiodącym
          (tint tła i tekstu) oraz gradientem pasków i akcentów.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {themes.map((t) => {
            const active = t.id === theme.id;
            return (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                aria-pressed={active}
                className={[
                  'group relative overflow-hidden rounded-2xl border p-4 text-left transition',
                  active
                    ? 'border-primary/60 bg-surface-2/80 ring-1 ring-primary/30'
                    : 'border-line bg-surface-2/40 hover:border-primary/30 hover:bg-surface-2/70',
                ].join(' ')}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-serif text-lg text-ink">{t.name}</div>
                    <div className="mt-0.5 text-xs text-ink-muted">
                      <span className="uppercase tracking-wider">
                        {t.mode === 'dark' ? 'ciemny' : 'jasny'}
                      </span>
                      <span> · </span>
                      <span>{t.description}</span>
                    </div>
                  </div>
                  {active && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                      <Check size={14} strokeWidth={2.5} />
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <span
                    className="h-6 w-6 rounded-full ring-1 ring-black/10"
                    style={{ background: t.primary }}
                    title="Kolor główny"
                  />
                  <span
                    className="h-6 w-6 rounded-full ring-1 ring-black/10"
                    style={{ background: t.accent }}
                    title="Kolor dodatkowy"
                  />
                  <span
                    className="ml-1 h-2 flex-1 rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${t.primary}, ${t.accent})`,
                    }}
                  />
                  <span
                    className="h-6 w-6 rounded-full ring-1 ring-black/10"
                    style={{
                      background: t.mode === 'dark' ? '#0d0c0b' : '#f4efe5',
                    }}
                    title={t.mode === 'dark' ? 'Ciemny' : 'Jasny'}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 size={16} className="text-primary" strokeWidth={1.75} />
            <h2 className="font-serif text-2xl text-ink">Własny motyw</h2>
          </div>
          {customActive && (
            <span className="rounded-full bg-primary/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
              aktywny
            </span>
          )}
        </div>
        <p className="text-sm text-ink-muted">
          Zbuduj własną paletę. Każda zmiana koloru lub trybu od razu aktywuje
          motyw „Własny".
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              Kolor główny
            </span>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-2">
              <input
                type="color"
                value={custom.primary}
                onChange={(e) => updateCustom({ primary: e.target.value })}
                aria-label="Kolor główny"
                className="h-10 w-14 cursor-pointer rounded-md border border-line bg-transparent"
              />
              <code className="font-mono text-xs uppercase text-ink-muted">
                {custom.primary}
              </code>
            </div>
          </label>

          <label className="space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              Kolor dodatkowy
            </span>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-2">
              <input
                type="color"
                value={custom.accent}
                onChange={(e) => updateCustom({ accent: e.target.value })}
                aria-label="Kolor dodatkowy"
                className="h-10 w-14 cursor-pointer rounded-md border border-line bg-transparent"
              />
              <code className="font-mono text-xs uppercase text-ink-muted">
                {custom.accent}
              </code>
            </div>
          </label>
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Tryb interfejsu
          </span>
          <div className="flex gap-2">
            {(['light', 'dark'] as ThemeMode[]).map((m) => {
              const active = custom.mode === m;
              return (
                <button
                  key={m}
                  onClick={() => updateCustom({ mode: m })}
                  aria-pressed={active}
                  className={[
                    'flex-1 rounded-xl border px-4 py-2 text-sm transition',
                    active
                      ? 'border-primary/60 bg-surface-2 text-ink'
                      : 'border-line bg-surface-2/40 text-ink-muted hover:bg-surface-2/70 hover:text-ink',
                  ].join(' ')}
                >
                  {m === 'light' ? 'Jasny' : 'Ciemny'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Podgląd gradientu
          </span>
          <div
            className="h-12 rounded-xl border border-line"
            style={{
              background: `linear-gradient(90deg, ${custom.primary}, ${custom.accent})`,
            }}
          />
        </div>
      </section>

      <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <h2 className="font-serif text-2xl text-ink">Model Gemini</h2>

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Klucz API
          </span>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="AIza…"
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
        </label>

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Wariant
          </span>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary/60"
          >
            <option value="gemini-2.5-flash">gemini-2.5-flash</option>
            <option value="gemini-2.5-pro">gemini-2.5-pro</option>
            <option value="gemini-2.0-flash">gemini-2.0-flash</option>
          </select>
        </label>

        <button
          onClick={save}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90"
        >
          {saved ? 'Zapisano ✓' : 'Zapisz'}
        </button>
      </section>
    </div>
  );
}
