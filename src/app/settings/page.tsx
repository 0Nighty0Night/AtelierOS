'use client';

import { LegalLinks } from '@/components/legal/legal-links';
import { AdminViewSwitch } from '@/components/admin-view-switch';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  Coffee,
  KeyRound,
  Languages,
  Lock,
  Palette,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wand2,
} from 'lucide-react';
import { PageHeader } from '@/components/atoms/page-header';
import { UiStylePicker } from '@/components/ui-style-picker';
import { AccountData } from '@/components/account-data';
import { PushToggle } from '@/components/push-toggle';
import { PencilCursorToggle } from '@/components/pencil-cursor';
import { useTheme } from '@/components/theme-provider';
import { useSession } from '@/components/session-provider';
import { AtelierInfo, CritiquePreferences } from '@/components/community/critique-preferences';
import {
  AUTO_DAY_THEME_ID,
  AUTO_NIGHT_THEME_ID,
  AUTO_THEME_ID,
  CUSTOM_THEME_ID,
  THEMES,
  ThemeMode,
  ThemePreset,
} from '@/lib/themes';

// Karta „Auto” w siatce motywów: kolory z motywu dziennego i nocnego.
const AUTO_PRESET: ThemePreset = {
  id: AUTO_THEME_ID,
  name: 'Auto',
  description: '',
  mode: 'light',
  primary: THEMES.find((t) => t.id === AUTO_DAY_THEME_ID)!.primary,
  accent: THEMES.find((t) => t.id === AUTO_NIGHT_THEME_ID)!.primary,
};
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { LanguageSwitcher } from '@/components/language-switcher';
import { BuyMeACoffee } from '@/components/buy-me-coffee';
import { ChangePasswordForm } from '@/components/change-password-form';
import { DrawingProfileOnboarding } from '@/components/drawing-profile-onboarding';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import {
  DrawingProfile,
  EMPTY_DRAWING_PROFILE,
  drawingOptionKey,
  isDrawingProfileEmpty,
} from '@/lib/drawing-profile';
import { loadProfile } from '@/lib/profile-client';

type Provider = 'gemini' | 'groq';

const GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (default, most reliable)' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite' },
  { id: 'gemini-3.6-flash', label: 'gemini-3.6-flash' },
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash' },
  { id: 'gemini-3.8-pro', label: 'gemini-3.8-pro' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro' },
];

const GROQ_MODELS = [
  {
    id: 'qwen/qwen3.8-27b',
    label: 'Qwen 3.8 27B (default, multimodal)',
  },
  {
    id: 'qwen/qwen3.6-27b',
    label: 'Qwen 3.6 27B (multimodal)',
  },
  {
    id: 'meta-models/muse-spark-open',
    label: 'Muse Spark Open (multimodal)',
  },
];

export default function SettingsPage() {
  const { theme, themeId, themes, custom, setTheme, updateCustom } = useTheme();
  const { t } = useI18n();
  const { isAdmin, workspaceMode, user, signOut } = useSession();
  const community = workspaceMode === 'community';
  const [tab, setTab] = useState<'general' | 'look' | 'mentor' | 'reset'>('general');

  const [provider, setProvider] = useState<Provider>('gemini');
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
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

  const [drawing, setDrawing] = useState<DrawingProfile>(EMPTY_DRAWING_PROFILE);
  const [drawingLoading, setDrawingLoading] = useState(true);
  const [editingDrawing, setEditingDrawing] = useState(false);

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
          setKeyError(t('settings.dbMissingProfiles'));
        } else if (error.message.includes('permission denied')) {
          setKeyError(t('settings.dbPermissionDenied'));
        } else if (
          error.message.includes('groq') &&
          error.message.includes('does not exist')
        ) {
          setKeyError(t('settings.dbMissingGroqColumns'));
        }
      } else if (prof) {
        if (prof.gemini_model) setGeminiModel(prof.gemini_model);
        if (prof.groq_model) setGroqModel(prof.groq_model);
        if (prof.ai_provider === 'groq') setProvider('groq');
      }
    });
    refreshKeys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadProfile()
      .then((p) => {
        if (cancelled) return;
        if (p) setDrawing(p.drawing);
        setDrawingLoading(false);
      })
      .catch(() => {
        if (!cancelled) setDrawingLoading(false);
      });
    return () => {
      cancelled = true;
    };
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
      t('settings.providerChanged', {
        provider: next === 'groq' ? 'Groq' : 'Gemini',
      })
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
        throw new Error(data.error ?? t('settings.keySaveError'));
      }
      const trimmed = apiKey.trim();
      setApiKey('');
      await refreshKeys();
      flash(trimmed ? t('settings.keySavedOk') : t('settings.keyRemoved'));
    } catch (e) {
      setKeyError(e instanceof Error ? e.message : t('common.errorLabel'));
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
      flash(t('settings.modelSaved'));
    }
    setSavingModel(false);
  }

  async function resetProgress() {
    if (!confirm(t('settings.confirmResetSkills'))) return;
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
      flash(t('settings.skillsReset'));
    } catch (e) {
      flash(e instanceof Error ? e.message : t('common.errorLabel'));
    } finally {
      setResetBusy(null);
    }
  }

  async function resetStreak() {
    if (!confirm(t('settings.confirmResetStreak'))) return;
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
      flash(t('settings.streakReset'));
    } catch (e) {
      flash(e instanceof Error ? e.message : t('common.errorLabel'));
    } finally {
      setResetBusy(null);
    }
  }

  async function clearGallery() {
    if (!confirm(t(community ? 'settings.confirmClearGalleryCommunity' : 'settings.confirmClearGallery'))) return;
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
      flash(t('settings.galleryCleared'));
    } catch (e) {
      flash(e instanceof Error ? e.message : t('common.errorLabel'));
    } finally {
      setResetBusy(null);
    }
  }

  function handleDrawingSaved(saved: DrawingProfile) {
    setDrawing(saved);
    setEditingDrawing(false);
    flash(t('drawingProfile.saved'));
  }

  const customActive = theme.id === CUSTOM_THEME_ID;
  const hasCurrentKey = provider === 'groq' ? hasGroqKey : hasGeminiKey;
  const currentModels = provider === 'groq' ? GROQ_MODELS : GEMINI_MODELS;
  const currentModel = provider === 'groq' ? groqModel : geminiModel;
  const setCurrentModel = provider === 'groq' ? setGroqModel : setGeminiModel;
  const providerLabel = provider === 'groq' ? 'Groq' : 'Gemini';

  const drawingSummary: ReadonlyArray<{
    label: TranslationKey;
    value: string;
  }> = [
    {
      label: 'drawingProfile.summaryMedia',
      value: drawing.media.length
        ? drawing.media
            .map((id) => t(drawingOptionKey('media', id)))
            .join(', ')
        : t('drawingProfile.none'),
    },
    {
      label: 'drawingProfile.summarySubjects',
      value: drawing.subjects.length
        ? drawing.subjects
            .map((id) => t(drawingOptionKey('subjects', id)))
            .join(', ')
        : t('drawingProfile.none'),
    },
    {
      label: 'drawingProfile.summaryStyle',
      value: drawing.style
        ? t(drawingOptionKey('style', drawing.style))
        : t('drawingProfile.none'),
    },
    {
      label: 'drawingProfile.summaryExperience',
      value: drawing.experience
        ? t(drawingOptionKey('experience', drawing.experience))
        : t('drawingProfile.none'),
    },
    {
      label: 'drawingProfile.summaryGoals',
      value: drawing.goals.length
        ? drawing.goals
            .map((id) => t(drawingOptionKey('goals', id)))
            .join(', ')
        : t('drawingProfile.none'),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('settings.module')} title={t('settings.title')} subtitle={t('settings.subtitle')} />

      {isAdmin && (
        <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-primary/40 bg-primary/[0.06] p-6 backdrop-blur-sm sm:flex-row sm:items-center sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck
              size={20}
              className="mt-0.5 shrink-0 text-primary"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="font-serif text-xl text-ink">
                {t('admin.title')}
              </h2>
              <p className="mt-0.5 max-w-md text-sm text-ink-muted">
                {t('admin.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
          <AdminViewSwitch />
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90"
          >
            <ShieldCheck size={14} strokeWidth={2} />
            {t('admin.openAdminPanel')}
          </Link>
          </div>
        </section>
      )}

      <AtelierInfo />

      <nav className="sticky top-14 z-10 -mx-1 flex gap-1 overflow-x-auto rounded-full border border-line bg-canvas/85 p-1 backdrop-blur-md" aria-label={t('settings.title')}>
        {(
          [
            ['general', 'settings.tabGeneral'],
            ['look', 'settings.tabLook'],
            ['mentor', community ? 'settings.tabCritique' : 'settings.tabMentor'],
            ['reset', 'settings.tabReset'],
          ] as const
        ).map(([id, key]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-pressed={tab === id}
            className={`shrink-0 flex-1 whitespace-nowrap rounded-full px-3 py-2 text-sm transition sm:px-4 ${
              tab === id ? 'bg-primary text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t(key)}
          </button>
        ))}
      </nav>

      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'general' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <Coffee size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">{t('support.title')}</h2>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">
          {t('support.description')}
        </p>
        <BuyMeACoffee />
      </section>

      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'general' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <Languages size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">
            {t('settings.language')}
          </h2>
        </div>
        <LanguageSwitcher layout="stacked" />
        <p className="text-xs text-ink-muted">{t('language.hint')}</p>
      </section>

      {/* Plan §10.2: w Community sekcji AI nie ma w drzewie Reacta (nie CSS). */}
      {community ? (
        <div className={tab === 'mentor' ? '' : 'hidden'}>
          <CritiquePreferences />
        </div>
      ) : (
      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'mentor' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <KeyRound size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">
            {t('settings.providerAi')}
          </h2>
        </div>
        <p className="text-sm text-ink-muted">
          {t('settings.providerAiDesc')}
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
                <div className="font-serif text-lg text-ink">
                  {t('settings.gemini')}
                </div>
                <div className="mt-0.5 text-xs text-ink-muted">
                  {t('settings.geminiDesc')}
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
                {hasGeminiKey ? t('settings.keyConfigured') : t('settings.noKey')}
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
                <div className="font-serif text-lg text-ink">
                  {t('settings.groq')}
                </div>
                <div className="mt-0.5 text-xs text-ink-muted">
                  {t('settings.groqDesc')}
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
                {hasGroqKey ? t('settings.keyConfigured') : t('settings.noKey')}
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
            {hasCurrentKey
              ? t('settings.keyConfigured')
              : t('settings.noKey')}
          </span>
        </div>

        {keyError && (
          <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
            <strong className="text-accent">
              {t('settings.dbErrorLabel')}:
            </strong>{' '}
            {keyError}
          </div>
        )}

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            {t('settings.apiKeyLabel', { provider: providerLabel })}
          </span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={
              hasCurrentKey
                ? t('settings.keyReplacePlaceholder')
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
            ? t('settings.hideInstructions')
            : t('settings.howToGetKey', { provider: providerLabel })}
        </button>

        {showInstructions && provider === 'gemini' && (
          <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-xs leading-relaxed text-ink-muted">
            <p className="mb-2 font-semibold text-ink">
              {t('settings.geminiKeyHelpTitle')}
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                {t('settings.geminiKeyStep1Prefix')}{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  aistudio.google.com/app/apikey
                </a>
              </li>
              <li>{t('settings.geminiKeyHelpStep2')}</li>
              <li>{t('settings.geminiKeyHelpStep3')}</li>
              <li>{t('settings.geminiKeyHelpStep4')}</li>
              <li>{t('settings.geminiKeyHelpStep5')}</li>
            </ol>
          </div>
        )}

        {showInstructions && provider === 'groq' && (
          <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-xs leading-relaxed text-ink-muted">
            <p className="mb-2 font-semibold text-ink">
              {t('settings.groqKeyHelpTitle')}
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                {t('settings.groqKeyStep1Prefix')}{' '}
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  console.groq.com/keys
                </a>
              </li>
              <li>{t('settings.groqKeyHelpStep2')}</li>
              <li>{t('settings.groqKeyHelpStep3')}</li>
              <li>{t('settings.groqKeyHelpStep4')}</li>
              <li>{t('settings.groqKeyHelpStep5')}</li>
            </ol>
            <p className="mt-2">{t('settings.groqKeyHelpNote')}</p>
          </div>
        )}

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            {t('settings.modelLabel', { provider: providerLabel })}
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
              {t('settings.modelHintGemini')}
            </p>
          )}
          {provider === 'groq' && (
            <p className="text-[11px] text-ink-muted/70">
              {t('settings.modelHintGroq')}
            </p>
          )}
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={saveKey}
            disabled={savingKey}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {savingKey ? t('common.saving') : t('settings.saveKey')}
          </button>
          <button
            onClick={saveModel}
            disabled={savingModel}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2 text-sm text-ink transition hover:bg-surface-2 disabled:opacity-40"
          >
            {savingModel ? t('common.saving') : t('settings.saveModel')}
          </button>
          {statusMsg && (
            <span className="self-center text-xs text-primary">{statusMsg}</span>
          )}
        </div>
      </section>
      )}

      {!community && (
      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'mentor' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <Pencil size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">
            {t('drawingProfile.settingsTitle')}
          </h2>
        </div>
        <p className="text-sm text-ink-muted">
          {t('drawingProfile.settingsDesc')}
        </p>

        {drawingLoading ? (
          <p className="text-xs text-ink-muted">{t('common.loading')}</p>
        ) : editingDrawing ? (
          <DrawingProfileOnboarding
            initial={drawing}
            onComplete={handleDrawingSaved}
            variant="inline"
          />
        ) : (
          <>
            {isDrawingProfileEmpty(drawing) ? (
              <p className="text-sm text-ink-muted">
                {t('drawingProfile.settingsEmpty')}
              </p>
            ) : (
              <>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {drawingSummary.map((row) => (
                    <div key={row.label} className="space-y-0.5">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                        {t(row.label)}
                      </dt>
                      <dd className="text-sm text-ink">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                {drawing.styleNotes && (
                  <p className="rounded-xl border border-line bg-surface-2/40 p-3 text-xs italic text-ink-muted">
                    {drawing.styleNotes}
                  </p>
                )}
                <p className="text-[11px] text-ink-muted/80">
                  {t('drawingProfile.mentorHint')}
                </p>
              </>
            )}
            <button
              type="button"
              onClick={() => setEditingDrawing(true)}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90"
            >
              <Pencil size={14} strokeWidth={2} />
              {t('drawingProfile.settingsEdit')}
            </button>
          </>
        )}
      </section>
      )}

      <div className={tab === 'look' ? '' : 'hidden'}>
        <UiStylePicker />
      </div>

      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'look' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <Palette size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">{t('settings.theme')}</h2>
        </div>
        <p className="text-sm text-ink-muted">{t('settings.themeDesc')}</p>
        <PencilCursorToggle />
        <PushToggle />

        <div className="grid gap-3 sm:grid-cols-2">
          {[AUTO_PRESET, ...themes].map((th) => {
            const isAuto = th.id === AUTO_THEME_ID;
            const active = th.id === themeId;
            const modeLabel = isAuto
              ? t('settings.themeModeAuto')
              : th.mode === 'dark'
              ? t('settings.themeModeDark')
              : t('settings.themeModeLight');
            const name = t(`theme.${th.id}.name` as TranslationKey);
            const description = t(
              `theme.${th.id}.description` as TranslationKey
            );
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
                    <div className="font-serif text-lg text-ink">{name}</div>
                    <div className="mt-0.5 text-xs text-ink-muted">
                      <span className="uppercase tracking-wider">
                        {modeLabel}
                      </span>
                      <span> · </span>
                      <span>{description}</span>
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
                      background: isAuto
                        ? 'linear-gradient(135deg, #f4efe5 50%, #0d0c0b 50%)'
                        : th.mode === 'dark'
                        ? '#0d0c0b'
                        : '#f4efe5',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'look' ? '' : 'hidden'}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 size={16} className="text-primary" strokeWidth={1.75} />
            <h2 className="font-serif text-xl text-ink">
              {t('settings.customTheme')}
            </h2>
          </div>
          {customActive && (
            <span className="rounded-full bg-primary/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
              {t('settings.customThemeActive')}
            </span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              {t('settings.primaryColor')}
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
              {t('settings.accentColor')}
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
            {t('settings.uiMode')}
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
                  {m === 'light' ? t('settings.light') : t('settings.dark')}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className={`space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'general' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">
            {t('settings.password')}
          </h2>
        </div>
        <ChangePasswordForm />
      </section>

      <section className={`space-y-3 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5 ${tab === 'general' ? '' : 'hidden'}`}>
        <h2 className="font-serif text-xl text-ink">{t('wsw.accountTitle')}</h2>
        <p className="text-sm text-ink-muted">
          {t('wsw.accountEmail')} <span className="text-ink">{user?.email}</span>
        </p>
        <button type="button" onClick={() => void signOut()} className="rounded-full border border-line px-4 py-2 text-sm text-ink-muted transition hover:text-ink">
          {t('wsw.signOut')}
        </button>
        <AccountData />
        <LegalLinks />
      </section>

      <section className={`space-y-4 rounded-2xl border border-accent/30 bg-accent/[0.04] p-4 backdrop-blur-sm sm:p-5 ${tab === 'reset' ? '' : 'hidden'}`}>
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-accent" strokeWidth={1.75} />
          <h2 className="font-serif text-xl text-ink">
            {t('settings.resetSection')}
          </h2>
        </div>
        <p className="text-sm text-ink-muted">{t('settings.resetDesc')}</p>

        <div className="space-y-2">
          {/* Paski mentora — w Community nie istnieją. */}
          {!community && (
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
                  ? t('settings.resettingSkills')
                  : t('settings.resetSkills')}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t('settings.resetSkillsDesc')}
              </p>
            </div>
          </button>
          )}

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
                  ? t('settings.resettingStreak')
                  : t('settings.resetStreak')}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t('settings.resetStreakDesc')}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {t('wsw.gentleStreak')}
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
                  ? t('settings.clearingGallery')
                  : t('settings.clearGallery')}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t(community ? 'settings.clearGalleryDescCommunity' : 'settings.clearGalleryDesc')}
              </p>
            </div>
          </button>
        </div>

        {statusMsg && <p className="text-xs text-primary">{statusMsg}</p>}
      </section>
    </div>
  );
}
