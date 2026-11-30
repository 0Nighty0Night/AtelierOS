'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  KeyRound,
  Languages,
  Palette,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { CUSTOM_THEME_ID, ThemeMode } from '@/lib/themes';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useI18n } from '@/lib/i18n/context';

type Provider = 'gemini' | 'groq';

const GEMINI_MODELS = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (domyślny)' },
  { id: 'gemini-3.8-pro', label: 'gemini-3.8-pro' },
  { id: 'gemini-3.6-flash', label: 'gemini-3.6-flash' },
  { id: 'gemini-3-flash', label: 'gemini-3-flash' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (stare konta)' },
  { id: 'gemini-2.0-flash', label: 'gemini-2.0-flash' },
];

const GROQ_MODELS = [
  {
    id: 'qwen/qwen3.8-27b',
    label: 'Qwen 3.8 27B (domyślny, multimodalny)',
  },
  {
    id: 'qwen/qwen3.6-27b',
    label: 'Qwen 3.6 27B (multimodalny)',
  },
  {
    id: 'meta-models/muse-spark-open',
    label: 'Muse Spark Open (multimodalny)',
  },
];

export default function SettingsPage() {
  const { theme, themes, custom, setTheme, updateCustom } = useTheme();
  const { t } = useI18n();

  const [provider, setProvider] = useState<Provider>('gemini');
  const [geminiModel, setGeminiModel] = useState('gemini-3.8-flash');
  const [groqModel, setGroqModel] = useState('qwen/qwen3.8-27b');

  const [apiKey, setApiKey] = useState('');
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [hasGroqKey, setHasGroqKey] = useState(false);

  const [keyError, setKeyError] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [savingModel, setSavingModel] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState<string | null>(null);

  async function refreshKeys() {
    try {
      const res = await fetch('/api/profile/gemini-key');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.error) setKeyError(data.error);
        return;
      }
      setKeyError(null);
      const data = await res.json();
      setHasGeminiKey(!!data?.gemini);
      setHasGroqKey(!!data?.groq);
      if (data?.provider === 'groq' || data?.provider === 'gemini') {
        setProvider(data.provider);
      }
    } catch {}
  }

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: prof, error } = await supabase
        .from('profiles')
        .select('gemini_model, groq_model, ai_provider')
        .eq('id', data.user.id)
        .maybeSingle();
      if (error) {
        if (
          error.message.includes('Could not find the table') ||
          error.message.includes('schema cache')
        ) {
          setKeyError(
            'Brak tabeli "public.profiles" w bazie Supabase. Uruchom migrację ' +
              'z supabase/migrations/0001_init.pgsql w Supabase → SQL Editor.'
          );
        } else if (error.message.includes('permission denied')) {
          setKeyError(
            'Brak uprawnień do tabeli profiles. Uruchom migrację ' +
              'z supabase/migrations/0002_profile_visual.pgsql.'
          );
        } else if (
          error.message.includes('groq') &&
          error.message.includes('does not exist')
        ) {
          setKeyError(
            'Brak kolumn Groq w tabeli profiles. Uruchom migrację ' +
              'z supabase/migrations/0006_groq.pgsql.'
          );
        }
      } else if (prof) {
        if (prof.gemini_model) setGeminiModel(prof.gemini_model);
        if (prof.groq_model) setGroqModel(prof.groq_model);
        if (prof.ai_provider === 'groq') setProvider('groq');
      }
    });
    refreshKeys();
  }, []);

  function flash(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2400);
  }

  async function selectProvider(next: Provider) {
    if (next === provider) return;
    setProvider(next);
    setApiKey('');
    setKeyError(null);
    setStatusMsg(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from('profiles')
      .upsert({ id: user.id, ai_provider: next }, { onConflict: 'id' })
      .select('id');
    flash(
      next === 'groq'
        ? 'Provider zmieniony na Groq'
        : 'Provider zmieniony na Gemini'
    );
  }

  async function saveKey() {
    setSavingKey(true);
    setKeyError(null);
    try {
      const res = await fetch('/api/profile/gemini-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? 'Nie udało się zapisać klucza');
      }
      const trimmed = apiKey.trim();
      setApiKey('');
      await refreshKeys();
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
    const patch =
      provider === 'groq'
        ? { groq_model: groqModel }
        : { gemini_model: geminiModel };
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, ...patch }, { onConflict: 'id' })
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
  const hasCurrentKey = provider === 'groq' ? hasGroqKey : hasGeminiKey;
  const currentModels = provider === 'groq' ? GROQ_MODELS : GEMINI_MODELS;
  const currentModel = provider === 'groq' ? groqModel : geminiModel;
  const setCurrentModel = provider === 'groq' ? setGroqModel : setGeminiModel;
  const providerLabel = provider === 'groq' ? 'Groq' : 'Gemini';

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
          Motyw, provider AI i klucz API. Wszystko synchronizuje się z Twoim
          kontem.
        </p>
      </header>

      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Languages size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">
            {t('settings.language')}
          </h2>
        </div>
        <LanguageSwitcher layout="stacked" />
        <p className="text-xs text-ink-muted">{t('language.hint')}</p>
      </section>

      <section className="space-y-5 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <KeyRound size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">Provider AI</h2>
        </div>
        <p className="text-sm text-ink-muted">
          Wybierz silnik mentora. Klucz jest szyfrowany (AES-256-GCM) po stronie
          serwera i nigdy nie trafia do przeglądarki innego urządzenia.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            onClick={() => selectProvider('gemini')}
            aria-pressed={provider === 'gemini'}
            className={[
              'rounded-2xl border p-4 text-left transition',
              provider === 'gemini'
                ? 'border-primary/60 bg-surface-2/80 ring-1 ring-primary/30'
                : 'border-line bg-surface-2/40 hover:border-primary/30 hover:bg-surface-2/70',
            ].join(' ')}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-serif text-lg text-ink">Google Gemini</div>
                <div className="mt-0.5 text-xs text-ink-muted">
                  Domyślny. Wymaga klucza z AI Studio.
                </div>
              </div>
              {provider === 'gemini' && (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                  <Check size={14} strokeWidth={2.5} />
                </span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  hasGeminiKey ? 'bg-emerald-500' : 'bg-zinc-500'
                }`}
              />
              <span className="text-[11px] text-ink-muted">
                {hasGeminiKey ? 'Klucz skonfigurowany' : 'Brak klucza'}
              </span>
            </div>
          </button>

          <button
            onClick={() => selectProvider('groq')}
            aria-pressed={provider === 'groq'}
            className={[
              'rounded-2xl border p-4 text-left transition',
              provider === 'groq'
                ? 'border-primary/60 bg-surface-2/80 ring-1 ring-primary/30'
                : 'border-line bg-surface-2/40 hover:border-primary/30 hover:bg-surface-2/70',
            ].join(' ')}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-serif text-lg text-ink">Groq · Qwen</div>
                <div className="mt-0.5 text-xs text-ink-muted">
                  Alternatywa. Bardzo szybki, wspiera obrazy.
                </div>
              </div>
              {provider === 'groq' && (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                  <Check size={14} strokeWidth={2.5} />
                </span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  hasGroqKey ? 'bg-emerald-500' : 'bg-zinc-500'
                }`}
              />
              <span className="text-[11px] text-ink-muted">
                {hasGroqKey ? 'Klucz skonfigurowany' : 'Brak klucza'}
              </span>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              hasCurrentKey ? 'bg-emerald-500' : 'bg-zinc-500'
            }`}
          />
          <span className="text-ink-muted">
            {providerLabel}:{' '}
            {hasCurrentKey ? 'klucz skonfigurowany' : 'brak klucza'}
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
            Klucz API ({providerLabel})
          </span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={
              hasCurrentKey
                ? 'Wklej nowy klucz, aby zastąpić'
                : provider === 'groq'
                ? 'gsk_…'
                : 'AIza…'
            }
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowInstructions((v) => !v)}
          className="text-xs text-primary hover:underline"
        >
          {showInstructions
            ? 'Ukryj instrukcję'
            : `Jak zdobyć klucz ${providerLabel} API?`}
        </button>

        {showInstructions && provider === 'gemini' && (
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
          </div>
        )}

        {showInstructions && provider === 'groq' && (
          <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-xs leading-relaxed text-ink-muted">
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Otwórz{' '}
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  console.groq.com/keys
                </a>
              </li>
              <li>
                Zaloguj się przez <strong>Google</strong>, <strong>GitHub</strong>{' '}
                albo <strong>email</strong>.
              </li>
              <li>
                Kliknij <strong>Create API Key</strong> (nazwa dowolna, np.
                „Atelier OS").
              </li>
              <li>
                Skopiuj klucz — zaczyna się od <code>gsk_…</code>. Pokazuje się
                tylko raz.
              </li>
              <li>Wklej go powyżej i zapisz.</li>
            </ol>
            <p className="mt-2">
              Darmowy plan Groq daje dzienny limit requestów i tokenów —
              wystarczy do codziennych sesji z mentorem. Modele Qwen i Muse
              Spark obsługują obrazy, więc mentor może oceniać Twoje prace tak
              samo jak przy Gemini.
            </p>
          </div>
        )}

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Model ({providerLabel})
          </span>
          <select
            value={currentModel}
            onChange={(e) => setCurrentModel(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary/60"
          >
            {currentModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          {provider === 'gemini' && (
            <p className="text-[11px] text-ink-muted/70">
              <code>gemini-2.5-flash</code> nie działa dla nowych kont Google.
              Jeśli widzisz błąd 404 — wybierz <code>gemini-3.8-flash</code>.
            </p>
          )}
          {provider === 'groq' && (
            <p className="text-[11px] text-ink-muted/70">
              Wszystkie modele Groq obsługują obrazy. Qwen 3.8 to domyślny,
              Qwen 3.6 i Muse Spark Open to alternatywy.
            </p>
          )}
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
          {themes.map((th) => {
            const active = th.id === theme.id;
            return (
              <button
                key={th.id}
                onClick={() => setTheme(th.id)}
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
                    <div className="font-serif text-lg text-ink">
                      {th.name}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-muted">
                      <span className="uppercase tracking-wider">
                        {th.mode === 'dark' ? 'ciemny' : 'jasny'}
                      </span>
                      <span> · </span>
                      <span>{th.description}</span>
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
                    style={{ background: th.primary }}
                  />
                  <span
                    className="h-6 w-6 rounded-full ring-1 ring-black/10"
                    style={{ background: th.accent }}
                  />
                  <span
                    className="ml-1 h-2 flex-1 rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${th.primary}, ${th.accent})`,
                    }}
                  />
                  <span
                    className="h-6 w-6 rounded-full ring-1 ring-black/10"
                    style={{
                      background: th.mode === 'dark' ? '#0d0c0b' : '#f4efe5',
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
