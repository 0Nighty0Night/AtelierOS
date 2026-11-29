'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  KeyRound,
  Palette,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { CUSTOM_THEME_ID, ThemeMode } from '@/lib/themes';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_SKILLS } from '@/lib/defaults';

export default function SettingsPage() {
  const { theme, themes, custom, setTheme, updateCustom } = useTheme();

  const [model, setModel] = useState('gemini-3.8-flash');
  const [apiKey, setApiKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [savingModel, setSavingModel] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState<string | null>(null);

  async function refreshHasKey() {
    try {
      const res = await fetch('/api/profile/gemini-key');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.error) setKeyError(data.error);
        return;
      }
      setKeyError(null);
      const data = await res.json();
      setHasKey(!!data?.hasKey);
    } catch {}
  }

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: prof, error } = await supabase
        .from('profiles')
        .select('gemini_model')
        .eq('id', data.user.id)
        .maybeSingle();
      if (error) {
        if (
          error.message.includes('Could not find the table') ||
          error.message.includes('schema cache')
        ) {
          setKeyError(
            'Brak tabeli "public.profiles" w bazie Supabase. Uruchom migrację ' +
              'z supabase/migrations/0001_init.pgsql w Supabase → SQL Editor, ' +
              'potem select pg_notify pgrst reload schema i odśwież stronę.'
          );
        } else if (error.message.includes('permission denied')) {
          setKeyError(
            'Brak uprawnień do tabeli profiles. Uruchom migrację ' +
              'z supabase/migrations/0002_profile_visual.pgsql (cała zawartość, ' +
              'jedno Run) w Supabase → SQL Editor.'
          );
        }
      } else if (prof?.gemini_model) {
        setModel(prof.gemini_model);
      }
    });
    refreshHasKey();
  }, []);

  function flash(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2400);
  }

  async function saveKey() {
    setSavingKey(true);
    setKeyError(null);
    try {
      const res = await fetch('/api/profile/gemini-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? 'Nie udało się zapisać klucza');
      }
      const trimmed = apiKey.trim();
      setApiKey('');
      await refreshHasKey();
      flash(trimmed ? 'Klucz zapisany ✓' : 'Klucz usunięty');
    } catch (e) {
      setKeyError(e instanceof Error ? e.message : 'Błąd');
    } finally {
      setSavingKey(false);
    }
  }

  async function saveModel() {
    setSavingModel(true);
    setKeyError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSavingModel(false);
      return;
    }
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, gemini_model: model }, { onConflict: 'id' })
      .select('id');
    if (error) {
      setKeyError(error.message);
    } else {
      flash('Model zapisany');
    }
    setSavingModel(false);
  }

  async function resetProgress() {
    if (
      !confirm(
        'Wyzerować paski umiejętności do 0? Tej operacji nie da się cofnąć.'
      )
    ) {
      return;
    }
    setResetBusy('progress');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase
        .from('profiles')
        .update({ skills: DEFAULT_SKILLS })
        .eq('id', user.id);
      if (error) throw new Error(error.message);
      flash('Paski wyzerowane');
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Błąd');
    } finally {
      setResetBusy(null);
    }
  }

  async function resetStreak() {
    if (!confirm('Wyzerować serię dni? Tej operacji nie da się cofnąć.')) {
      return;
    }
    setResetBusy('streak');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase
        .from('profiles')
        .update({ streak_count: 0, streak_last_date: '' })
        .eq('id', user.id);
      if (error) throw new Error(error.message);
      flash('Seria wyzerowana');
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Błąd');
    } finally {
      setResetBusy(null);
    }
  }

  async function clearGallery() {
    if (
      !confirm(
        'Usunąć WSZYSTKIE zdjęcia z galerii? Posty pozostaną, ale stare zdjęcia znikną z biblioteki. Tej operacji nie da się cofnąć.'
      )
    ) {
      return;
    }
    setResetBusy('gallery');
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase
        .from('gallery_items')
        .delete()
        .eq('user_id', user.id);
      if (error) throw new Error(error.message);
      flash('Galeria wyczyszczona');
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Błąd');
    } finally {
      setResetBusy(null);
    }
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
          Motyw, model Gemini i klucz API. Wszystko synchronizuje się z Twoim
          kontem.
        </p>
      </header>

      <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <KeyRound size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">Gemini API</h2>
        </div>
        <p className="text-sm text-ink-muted">
          Klucz jest szyfrowany (AES-256-GCM) po stronie serwera i nigdy nie
          trafia do przeglądarki innego urządzenia.
        </p>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              hasKey ? 'bg-emerald-500' : 'bg-zinc-500'
            }`}
          />
          <span className="text-ink-muted">
            {hasKey ? 'Klucz skonfigurowany' : 'Brak klucza'}
          </span>
        </div>

        {keyError && (
          <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
            <strong className="text-accent">Błąd bazy danych:</strong>{' '}
            {keyError}
          </div>
        )}

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Klucz API
          </span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={hasKey ? 'Wklej nowy klucz, aby zastąpić' : 'AIza…'}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowInstructions((v) => !v)}
          className="text-xs text-primary hover:underline"
        >
          {showInstructions ? 'Ukryj instrukcję' : 'Jak zdobyć klucz Gemini API?'}
        </button>

        {showInstructions && (
          <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-xs leading-relaxed text-ink-muted">
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Otwórz{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  aistudio.google.com/app/apikey
                </a>
              </li>
              <li>Zaloguj się kontem Google.</li>
              <li>Kliknij <strong>Create API key</strong>.</li>
              <li>Skopiuj klucz (zwykle zaczyna się od <code>AIza</code>).</li>
              <li>Wklej go powyżej i zapisz.</li>
            </ol>
            <p className="mt-2">
              Darmowy plan Gemini wystarczy do codziennych sesji. Jeśli klucz
              wycieknie — skasuj go w AI Studio i utwórz nowy.
            </p>
          </div>
        )}

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Model
          </span>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary/60"
          >
            <option value="gemini-3.8-flash">gemini-3.8-flash</option>
            <option value="gemini-3.8-pro">gemini-3.8-pro</option>
            <option value="gemini-3-flash">gemini-3-flash</option>
            <option value="gemini-2.5-pro">gemini-2.5-pro</option>
            <option value="gemini-2.5-flash">gemini-2.5-flash (stare konta)</option>
            <option value="gemini-2.0-flash">gemini-2.0-flash</option>
          </select>
          <p className="text-[11px] text-ink-muted/70">
            <code>gemini-2.5-flash</code> nie działa dla nowych kont Google.
            Jeśli widzisz błąd 404 — wybierz <code>gemini-3.8-flash</code>.
          </p>
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={saveKey}
            disabled={savingKey}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {savingKey ? 'Zapisuję…' : 'Zapisz klucz'}
          </button>
          <button
            onClick={saveModel}
            disabled={savingModel}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2 text-sm text-ink transition hover:bg-surface-2 disabled:opacity-40"
          >
            {savingModel ? 'Zapisuję…' : 'Zapisz model'}
          </button>
          {statusMsg && (
            <span className="self-center text-xs text-primary">{statusMsg}</span>
          )}
        </div>
      </section>

      <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Palette size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">Motyw</h2>
        </div>
        <p className="text-sm text-ink-muted">
          Motyw steruje jasnością interfejsu, kolorem wiodącym (tint tła i
          tekstu) oraz gradientem pasków i akcentów. Zapisuje się na Twoim
          koncie.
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
                  />
                  <span
                    className="h-6 w-6 rounded-full ring-1 ring-black/10"
                    style={{ background: t.accent }}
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
      </section>

      <section className="space-y-5 rounded-3xl border border-accent/30 bg-accent/[0.04] p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-accent" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">Reset / czyszczenie</h2>
        </div>
        <p className="text-sm text-ink-muted">
          Operacje nieodwracalne. Profil konta zostaje — zerowane są tylko dane.
        </p>

        <div className="space-y-2">
          <button
            onClick={resetProgress}
            disabled={resetBusy === 'progress'}
            className="flex w-full items-start gap-3 rounded-2xl border border-line bg-surface/70 p-4 text-left transition hover:border-accent/40 hover:bg-surface-2/60 disabled:opacity-50"
          >
            <RotateCcw
              size={16}
              className="mt-0.5 shrink-0 text-accent"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">
                {resetBusy === 'progress'
                  ? 'Resetuję paski…'
                  : 'Zeruj paski umiejętności'}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Wszystkie 6 pasków wraca do 0. Profil i galeria zostają.
              </p>
            </div>
          </button>

          <button
            onClick={resetStreak}
            disabled={resetBusy === 'streak'}
            className="flex w-full items-start gap-3 rounded-2xl border border-line bg-surface/70 p-4 text-left transition hover:border-accent/40 hover:bg-surface-2/60 disabled:opacity-50"
          >
            <RotateCcw
              size={16}
              className="mt-0.5 shrink-0 text-accent"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">
                {resetBusy === 'streak'
                  ? 'Resetuję serię…'
                  : 'Zeruj serię dni'}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Seria dni wraca do 0. Następne rysowanie zacznie nową serię od
                dnia 1.
              </p>
            </div>
          </button>

          <button
            onClick={clearGallery}
            disabled={resetBusy === 'gallery'}
            className="flex w-full items-start gap-3 rounded-2xl border border-line bg-surface/70 p-4 text-left transition hover:border-accent/40 hover:bg-surface-2/60 disabled:opacity-50"
          >
            <Trash2
              size={16}
              className="mt-0.5 shrink-0 text-accent"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">
                {resetBusy === 'gallery'
                  ? 'Czyszczę galerię…'
                  : 'Wyczyść całą galerię'}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Usuwa wszystkie zdjęcia z galerii. Opublikowane posty zostają.
              </p>
            </div>
          </button>
        </div>

        {statusMsg && <p className="text-xs text-primary">{statusMsg}</p>}
      </section>
    </div>
  );
}
