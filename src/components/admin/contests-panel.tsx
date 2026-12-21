'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Eye, EyeOff, Flag, ImagePlus, Megaphone, Pencil, Trash2, Trophy, Undo2, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { fileToDataUrl } from '@/lib/photo-upload';
import { DEFAULT_RULES, slugify, type AdminContest, type ContestPhase } from '@/lib/contests';
import {
  adminCreateContest,
  adminDeleteContest,
  adminLoadContests,
  adminUpdateContest,
  type ContestForm,
  type ContestResult,
} from '@/lib/contests-client';
import { ContestRulesFields, rulesToForm } from './contest-rules-fields';
import { ContestEntriesModeration } from './contest-entries-moderation';

type Notify = (kind: 'ok' | 'error', text: string) => void;

const card =
  'space-y-4 rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm sm:p-8';
const btn =
  'inline-flex items-center gap-1 rounded-full border border-line bg-surface-2/60 px-3 py-1 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40';
const input =
  'w-full rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-sm text-ink outline-none focus:border-primary';
const label = 'block space-y-1 text-xs text-ink-muted';

const DAY = 24 * 3600 * 1000;

/** ISO → wartość `<input type="datetime-local">` w strefie przeglądarki. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const fromLocalInput = (v: string) => new Date(v).toISOString();

/** Gotowe długości konkursu: zgłoszenia + osobne dni na głosowanie. */
const PRESETS: [TranslationKey, number, number][] = [
  ['contests.admin.presetWeekend', 2, 1],
  ['contests.admin.presetWeek', 7, 3],
  ['contests.admin.presetMonth', 28, 7],
];

function emptyForm(): ContestForm {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  return {
    title: '',
    topic: '',
    tagline: '',
    description: '',
    rules: '',
    prize: '',
    coverImage: null,
    showOnLanding: true,
    ...rulesToForm(DEFAULT_RULES),
    startsAt: start.toISOString(),
    submissionsEndAt: new Date(start.getTime() + 7 * DAY).toISOString(),
    votingEndAt: new Date(start.getTime() + 10 * DAY).toISOString(),
  };
}

function formOf(c: AdminContest): ContestForm {
  return {
    slug: c.slug,
    title: c.title,
    topic: c.topic,
    tagline: c.tagline,
    description: c.description,
    rules: c.rules,
    prize: c.prize,
    coverImage: c.cover_image,
    showOnLanding: c.show_on_landing,
    ...rulesToForm(c.settings),
    hideScores: c.hide_scores,
    startsAt: c.starts_at,
    submissionsEndAt: c.submissions_end_at,
    votingEndAt: c.voting_end_at,
  };
}

const PHASE_TONE: Record<ContestPhase, string> = {
  draft: 'border-line text-ink-muted',
  upcoming: 'border-accent/50 text-accent',
  open: 'border-primary/60 text-primary',
  voting: 'border-primary/60 text-primary',
  finished: 'border-line text-ink-muted',
};

export function ContestsPanel({ notify }: { notify: Notify }) {
  const { t, language } = useI18n();
  const [items, setItems] = useState<AdminContest[]>([]);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<ContestForm>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [moderating, setModerating] = useState<string | null>(null);

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(language === 'pl' ? 'pl-PL' : 'en-GB', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });

  const load = useCallback(async () => {
    const r = await adminLoadContests();
    if (r.ok && r.data) {
      setItems(r.data.contests);
      setMissing(r.data.missing);
    }
  }, []);
  useEffect(() => {
    let off = false;
    adminLoadContests().then((r) => {
      if (off || !r.ok || !r.data) return;
      setItems(r.data.contests);
      setMissing(r.data.missing);
    });
    return () => {
      off = true;
    };
  }, []);

  async function run<T>(fn: () => Promise<ContestResult<T>>, okText: string) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    notify(r.ok ? 'ok' : 'error', r.ok ? okText : (r.error ?? t('admin.actionError')));
    if (r.ok) await load();
    return r.ok;
  }

  const set = <K extends keyof ContestForm>(k: K, v: ContestForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    // nagrody ponad liczbę miejsc (po zmniejszeniu podium) nie mają sensu
    const body = { ...form, prizes: form.prizes.slice(0, form.winnersCount) };
    const ok =
      editing === 'new'
        ? await run(() => adminCreateContest(body), t('contests.admin.created'))
        : await run(() => adminUpdateContest(editing as string, body), t('admin2.saved'));
    if (ok) setEditing(null);
  }

  const slugPreview = form.slug || slugify(form.title) || '…';

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center gap-2">
        <Trophy size={18} className="text-primary" strokeWidth={1.75} />
        <h2 className="font-serif text-2xl text-ink">{t('contests.admin.title')}</h2>
        {editing === null && (
          <button
            type="button"
            className={`${btn} ml-auto !bg-primary !text-white`}
            onClick={() => {
              setForm(emptyForm());
              setEditing('new');
            }}
          >
            {t('contests.admin.new')}
          </button>
        )}
      </div>
      <p className="text-xs text-ink-muted">{t('contests.admin.desc')}</p>
      {missing && <p className="text-xs text-accent">{t('contests.admin.migrationHint')}</p>}

      {editing !== null && (
        <div className="space-y-4 rounded-2xl border border-line/70 bg-surface-2/30 p-4">
          <div className="flex items-center">
            <h3 className="font-serif text-lg text-ink">
              {editing === 'new' ? t('contests.admin.new') : t('contests.admin.edit')}
            </h3>
            <button type="button" className={`${btn} ml-auto`} onClick={() => setEditing(null)} aria-label={t('contests.admin.cancel')}>
              <X size={12} />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              <span>{t('contests.admin.fTitle')}</span>
              <input className={input} maxLength={120} value={form.title} onChange={(e) => set('title', e.target.value)} />
            </label>
            <label className={label}>
              <span>{t('contests.admin.fSlug')}</span>
              <input
                className={input}
                maxLength={60}
                value={form.slug ?? ''}
                placeholder={slugify(form.title) ?? ''}
                onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') || undefined)}
              />
              <span className="font-mono text-[10px]">/contests/{slugPreview}</span>
            </label>
            <label className={label}>
              <span>{t('contests.admin.fTopic')}</span>
              <input className={input} maxLength={120} value={form.topic} onChange={(e) => set('topic', e.target.value)} placeholder={t('contests.admin.fTopicHint')} />
            </label>
            <label className={label}>
              <span>{t('contests.admin.fTagline')}</span>
              <input className={input} maxLength={200} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} />
            </label>
          </div>

          <label className={label}>
            <span>{t('contests.admin.fDescription')}</span>
            <textarea className={input} rows={4} maxLength={4000} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              <span>{t('contests.admin.fRules')}</span>
              <textarea className={input} rows={4} maxLength={4000} value={form.rules} onChange={(e) => set('rules', e.target.value)} placeholder={t('contests.admin.fRulesHint')} />
            </label>
            <label className={label}>
              <span>{t('contests.admin.fPrize')}</span>
              <textarea className={input} rows={4} maxLength={300} value={form.prize} onChange={(e) => set('prize', e.target.value)} placeholder={t('contests.admin.fPrizeHint')} />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>{t('contests.admin.fDates')}</span>
              {PRESETS.map(([key, subDays, voteDays]) => (
                <button
                  key={key}
                  type="button"
                  className={btn}
                  onClick={() => {
                    const s = Date.parse(form.startsAt) || Date.now();
                    setForm((f) => ({
                      ...f,
                      submissionsEndAt: new Date(s + subDays * DAY).toISOString(),
                      votingEndAt: new Date(s + (subDays + voteDays) * DAY).toISOString(),
                    }));
                  }}
                >
                  {t(key)}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['startsAt', 'contests.admin.fStarts'],
                  ['submissionsEndAt', 'contests.admin.fSubmissionsEnd'],
                  ['votingEndAt', 'contests.admin.fVotingEnd'],
                ] as const
              ).map(([k, key]) => (
                <label key={k} className={label}>
                  <span>{t(key)}</span>
                  <input
                    type="datetime-local"
                    className={input}
                    value={toLocalInput(form[k])}
                    onChange={(e) => e.target.value && set(k, fromLocalInput(e.target.value))}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className={`${btn} cursor-pointer`}>
              <ImagePlus size={12} />
              {t('contests.admin.fCover')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    set('coverImage', await fileToDataUrl(file));
                  } catch {
                    notify('error', t('contests.admin.coverError'));
                  }
                }}
              />
            </label>
            {form.coverImage && (
              <span className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.coverImage} alt="" className="h-16 w-28 rounded-lg object-cover" />
                <button
                  type="button"
                  className="absolute -right-2 -top-2 rounded-full bg-surface p-0.5 text-ink-muted"
                  onClick={() => set('coverImage', null)}
                  aria-label={t('admin2.delete')}
                >
                  <X size={12} />
                </button>
              </span>
            )}
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={form.showOnLanding} onChange={(e) => set('showOnLanding', e.target.checked)} />
              {t('contests.admin.fLanding')}
            </label>
          </div>

          <ContestRulesFields
            form={form}
            set={set}
            live={editing !== 'new' && items.find((c) => c.id === editing)?.status === 'published'}
          />

          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] text-ink-muted">{t('contests.admin.draftNote')}</p>
            <button
              type="button"
              disabled={busy || form.title.trim().length < 3}
              className={`${btn} ml-auto !bg-primary !text-white`}
              onClick={save}
            >
              {editing === 'new' ? t('contests.admin.createDraft') : t('contests.admin.save')}
            </button>
          </div>
        </div>
      )}

      {items.length === 0 && !missing && editing === null && (
        <p className="text-sm text-ink-muted">{t('contests.admin.empty')}</p>
      )}

      <ul className="divide-y divide-line/60">
        {items.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            {c.cover_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.cover_image} alt="" className="h-12 w-20 rounded-lg object-cover" />
            ) : (
              <span className="flex h-12 w-20 items-center justify-center rounded-lg border border-line/60 text-ink-muted">
                <Trophy size={16} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-ink">
                {c.title}{' '}
                <span className={`ml-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${PHASE_TONE[c.phase]}`}>
                  {t(`contests.phase.${c.phase}` as TranslationKey)}
                </span>
              </p>
              <p className="font-mono text-[10px] text-ink-muted">
                {fmt(c.starts_at)} → {fmt(c.submissions_end_at)} → {fmt(c.voting_end_at)} ·{' '}
                {t('contests.admin.entries', { count: c.entry_count })}
                {c.status !== 'draft' && !c.show_on_landing ? ` · ${t('contests.admin.notOnLanding')}` : ''}
                {c.results_state === 'pending' ? ` · ${t('contests.admin.statePending')}` : ''}
                {c.results_state === 'void' ? ` · ${t('contests.admin.stateVoid')}` : ''}
              </p>
            </div>
            <Link href={`/contests/${c.slug}`} className={btn}>
              <Eye size={12} /> {c.status === 'draft' ? t('contests.admin.preview') : t('contests.admin.open')}
            </Link>
            <button
              type="button"
              className={btn}
              aria-expanded={moderating === c.id}
              onClick={() => setModerating((m) => (m === c.id ? null : c.id))}
            >
              {moderating === c.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />} {t('contests.admin.modOpen')}
            </button>
            {c.phase === 'finished' && c.settings.results_mode === 'manual' && c.status !== 'draft' && (
              c.results_published_at ? (
                <button
                  type="button"
                  disabled={busy}
                  className={btn}
                  onClick={() =>
                    window.confirm(t('contests.admin.unannounceConfirm')) &&
                    run(() => adminUpdateContest(c.id, { resultsPublished: false }), t('contests.admin.unannounced'))
                  }
                >
                  <Undo2 size={12} /> {t('contests.admin.unannounce')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  className={`${btn} !border-primary/60 !text-primary`}
                  onClick={() =>
                    window.confirm(t('contests.admin.announceConfirm')) &&
                    run(() => adminUpdateContest(c.id, { resultsPublished: true }), t('contests.admin.announced'))
                  }
                >
                  <Megaphone size={12} /> {t('contests.admin.announce')}
                </button>
              )
            )}
            <button
              type="button"
              className={btn}
              onClick={() => {
                setForm(formOf(c));
                setEditing(c.id);
              }}
            >
              <Pencil size={12} /> {t('contests.admin.edit')}
            </button>
            {c.status === 'draft' ? (
              <button
                type="button"
                disabled={busy}
                className={`${btn} !border-primary/60 !text-primary`}
                onClick={() => run(() => adminUpdateContest(c.id, { status: 'published' }), t('contests.admin.published'))}
              >
                <Eye size={12} /> {t('contests.admin.publish')}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                className={btn}
                onClick={() => run(() => adminUpdateContest(c.id, { status: 'draft' }), t('contests.admin.hidden'))}
              >
                <EyeOff size={12} /> {t('contests.admin.hide')}
              </button>
            )}
            {c.status === 'published' && c.phase !== 'finished' && (
              <button
                type="button"
                disabled={busy}
                className={btn}
                onClick={() =>
                  window.confirm(t('contests.admin.closeConfirm')) &&
                  run(() => adminUpdateContest(c.id, { status: 'closed' }), t('contests.admin.closed'))
                }
              >
                <Flag size={12} /> {t('contests.admin.close')}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className={btn}
              aria-label={t('admin2.delete')}
              onClick={() =>
                window.confirm(t('contests.admin.deleteConfirm', { title: c.title })) &&
                run(() => adminDeleteContest(c.id), t('admin2.deleted'))
              }
            >
              <Trash2 size={12} />
            </button>
            {moderating === c.id && (
              <div className="w-full rounded-2xl border border-line/60 bg-surface-2/30 p-3">
                <ContestEntriesModeration contestId={c.id} notify={notify} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
