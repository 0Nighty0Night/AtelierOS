'use client';

import { LegalPanel } from '@/components/admin/legal-panel';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  Feather,
  Flag,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { BannedBadge } from '@/components/admin-badge';
import {
  ActivityPanel,
  AnnouncementsPanel,
  ContentPanel,
  UsersPanel,
} from '@/components/admin/admin-panels';
import { useI18n } from '@/lib/i18n/context';
import { ContestsPanel } from '@/components/admin/contests-panel';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import {
  AdminOverviewBanned,
  AdminOverviewStats,
  AdminCuratedPost,
  AdminReportedPost,
  adminDeletePost,
  dismissReports,
  setPostCurated,
  loadAdminOverview,
  askDecision,
  unbanUser,
} from '@/lib/admin-client';
import {
  clearEditorial,
  getEditorialEntry,
  loadEditorial,
  saveEditorial,
  EDITORIAL_KINDS,
  EDITORIAL_LANGUAGES,
  EDITORIAL_MAX_BODY,
  EDITORIAL_MAX_TITLE,
  type EditorialKind,
  type EditorialLanguage,
  type EditorialMap,
} from '@/lib/editorial-client';

type Tab = 'overview' | 'users' | 'moderation' | 'content' | 'announcements' | 'contests' | 'editorial' | 'legal';
const TABS: [Tab, TranslationKey][] = [
  ['overview', 'admin2.tabOverview'],
  ['users', 'admin2.tabUsers'],
  ['moderation', 'admin2.tabModeration'],
  ['legal', 'admin2.tabLegal'],
  ['content', 'admin2.tabContent'],
  ['announcements', 'admin2.tabAnnouncements'],
  ['contests', 'admin2.tabContests'],
  ['editorial', 'admin2.tabEditorial'],
];

type Toast = { kind: 'ok' | 'error'; text: string };

/**
 * Mapa `kind → klucz tłumaczenia` dla etykiety rodzaju treści.
 * Trzymamy ją tutaj (a nie w `editorial.ts`), bo `editorial.ts` nie
 * powinien znać warstwy i18n — testy w `editorial.test.ts` nie potrzebują
 * `TranslationKey`.
 */
const EDITORIAL_KIND_LABEL_KEY: Record<EditorialKind, TranslationKey> = {
  weekly_task: 'admin.editorialKindWeekly',
  monthly_task: 'admin.editorialKindMonthly',
  daily_message: 'admin.editorialKindDaily',
};

function initialOf(name: string | null | undefined): string {
  return (name?.[0] ?? '?').toUpperCase();
}

export default function AdminPage() {
  const { user, isAdmin, loading: sessionLoading } = useSession();
  const { t, language } = useI18n();

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [banned, setBanned] = useState<AdminOverviewBanned[]>([]);
  const [reports, setReports] = useState<AdminReportedPost[]>([]);
  const [curated, setCurated] = useState<AdminCuratedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [tab, setTab] = useState<Tab>('overview');

  // ---- Treści redakcyjne (zadanie tygodnia / miesiąca / wiadomość dnia) ----
  const [editorial, setEditorial] = useState<EditorialMap>(new Map());
  const [editorialLoaded, setEditorialLoaded] = useState(false);
  const [editorialEdits, setEditorialEdits] = useState<
    Record<string, { title: string; body: string }>
  >({});
  const [editorialBusy, setEditorialBusy] = useState<string | null>(null);

  function formatDate(iso: string | null): string | null {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString(
      language === 'pl' ? 'pl-PL' : 'en-US',
      { day: 'numeric', month: 'short', year: 'numeric' }
    );
  }

  /**
   * Przeładowuje statystyki + listę banów (+ wyniki wyszukiwania, jeśli
   * zapytanie ma sensowną długość). Trzyma się jednego `query`, dzięki czemu
   * po ban/unban lista wyników jest spójna z tym, co user widzi w inpucie.
   */
  const reload = useCallback(async () => {
    const data = await loadAdminOverview();
    if (!data) return false;
    setStats(data.stats ?? null);
    setBanned(data.banned ?? []);
    setReports(data.reports ?? []);
    setCurated(data.curated ?? []);
    return true;
  }, []);

  // Pierwsze ładowanie (statystyki + lista banów).
  useEffect(() => {
    if (sessionLoading) return;
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadAdminOverview().then((data) => {
      if (cancelled) return;
      if (data) {
        setStats(data.stats ?? null);
        setBanned(data.banned ?? []);
        setReports(data.reports ?? []);
        setCurated(data.curated ?? []);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, sessionLoading]);

  // Ładowanie treści redakcyjnych. Odpalane raz na wejściu do panelu —
  // po zapisie/wyczyszczeniu reloadujemy jawnie w handlerze (`loadEditorial()`),
  // żeby uniknąć pętli „zapis → efekt → zapis".
  useEffect(() => {
    if (sessionLoading) return;
    if (!isAdmin) {
      setEditorialLoaded(false);
      return;
    }
    let cancelled = false;
    loadEditorial()
      .then((map) => {
        if (cancelled) return;
        setEditorial(map);
        const edits: Record<string, { title: string; body: string }> = {};
        for (const kind of EDITORIAL_KINDS) {
          for (const lang of EDITORIAL_LANGUAGES) {
            const entry = getEditorialEntry(map, kind, lang);
            edits[`${kind}:${lang}`] = {
              title: entry?.title ?? '',
              body: entry?.body ?? '',
            };
          }
        }
        setEditorialEdits(edits);
        setEditorialLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setEditorialLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, sessionLoading]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  async function doReportAction(
    postId: string,
    action: 'delete' | 'dismiss'
  ): Promise<void> {
    const decision = action === 'delete' ? askDecision(t, t('admin.deletePostConfirm')) : null;
    if (action === 'delete' && !decision) return;
    setBusy(`report:${postId}`);
    const res =
      decision
        ? await adminDeletePost(postId, decision)
        : await dismissReports(postId);
    setBusy(null);
    if (res.ok) {
      setToast({
        kind: 'ok',
        text: t(action === 'delete' ? 'admin.reportDeleted' : 'admin.reportDismissed'),
      });
      await reload();
    } else {
      setToast({ kind: 'error', text: res.error ?? t('admin.actionError') });
    }
  }

  async function doUncurate(postId: string): Promise<void> {
    setBusy(`curate:${postId}`);
    const res = await setPostCurated(postId, false);
    setBusy(null);
    if (res.ok) {
      setToast({ kind: 'ok', text: t('admin.uncurateSuccess') });
      await reload();
    } else {
      setToast({ kind: 'error', text: res.error ?? t('admin.actionError') });
    }
  }

  async function doUnban(target: {
    id: string;
    display_name: string | null;
  }): Promise<void> {
    const name = target.display_name ?? target.id;
    if (!window.confirm(t('admin.unbanConfirm', { name }))) return;
    setBusy(`unban:${target.id}`);
    const res = await unbanUser(target.id);
    setBusy(null);
    if (res.ok) {
      setToast({ kind: 'ok', text: t('admin.unbanSuccess') });
      await reload();
    } else {
      setToast({ kind: 'error', text: res.error ?? t('admin.actionError') });
    }
  }

  async function doRefresh(): Promise<void> {
    if (busy) return;
    setBusy('refresh');
    const ok = await reload();
    if (!ok) setToast({ kind: 'error', text: t('admin.actionError') });
    setBusy(null);
  }

  function setEditorialField(
    kind: EditorialKind,
    lang: EditorialLanguage,
    field: 'title' | 'body',
    value: string
  ): void {
    const key = `${kind}:${lang}`;
    setEditorialEdits((prev) => {
      const current = prev[key] ?? { title: '', body: '' };
      return { ...prev, [key]: { ...current, [field]: value } };
    });
  }

  async function handleEditorialSave(
    kind: EditorialKind,
    lang: EditorialLanguage
  ): Promise<void> {
    const key = `${kind}:${lang}`;
    const draft = editorialEdits[key] ?? { title: '', body: '' };
    if (!draft.body.trim()) {
      setToast({
        kind: 'error',
        text: t('admin.editorialBodyRequired'),
      });
      return;
    }
    setEditorialBusy(key);
    try {
      await saveEditorial(kind, lang, draft.title, draft.body);
      const map = await loadEditorial();
      setEditorial(map);
      setToast({ kind: 'ok', text: t('admin.editorialSaved') });
    } catch (e) {
      setToast({
        kind: 'error',
        text: e instanceof Error ? e.message : t('admin.editorialError'),
      });
    } finally {
      setEditorialBusy(null);
    }
  }

  async function handleEditorialClear(
    kind: EditorialKind,
    lang: EditorialLanguage
  ): Promise<void> {
    if (!window.confirm(t('admin.editorialClearConfirm'))) return;
    const key = `${kind}:${lang}`;
    setEditorialBusy(key);
    try {
      await clearEditorial(kind, lang);
      const map = await loadEditorial();
      setEditorial(map);
      setEditorialEdits((prev) => ({
        ...prev,
        [key]: { title: '', body: '' },
      }));
      setToast({ kind: 'ok', text: t('admin.editorialCleared') });
    } catch (e) {
      setToast({
        kind: 'error',
        text: e instanceof Error ? e.message : t('admin.editorialError'),
      });
    } finally {
      setEditorialBusy(null);
    }
  }

  if (sessionLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('admin.loading')}
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-3xl border border-line bg-surface/70 p-8 text-center backdrop-blur-sm">
        <ShieldCheck
          size={30}
          className="mx-auto text-accent"
          strokeWidth={1.75}
        />
        <h1 className="font-serif text-2xl text-ink">
          {t('admin.accessDenied')}
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          {t('admin.accessDeniedDesc')}
        </p>
        <Link
          href="/stats"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white transition hover:opacity-90"
        >
          {t('admin.backToApp')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          {t('admin.module')}
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          {t('admin.title')}
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          {t('admin.subtitle')}
        </p>
        <button
          type="button"
          onClick={doRefresh}
          disabled={!!busy}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40"
        >
          {busy === 'refresh' ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <RefreshCw size={12} strokeWidth={2} />
          )}
          {t('admin.refresh')}
        </button>
      </header>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 size={14} className="animate-spin" />
          {t('admin.loading')}
        </div>
      )}

      {/*
        Karty statystyk — 6 metryk (moderacja + treść). `sm:grid-cols-2
        lg:grid-cols-3` daje 2 rzędy po 3 karty na desktopie, 3 rzędy po 2
        na tablecie i pojedynczą kolumnę na telefonie. Wszystkie pola mają
        `?? 0`, bo starszy serwer (bez nowych metryk) zwracałby `undefined`.
      */}
      <nav
        aria-label={t('admin.title')}
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {TABS.map(([id, key]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={[
              'shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-xs transition',
              tab === id
                ? 'border-primary bg-primary/15 text-ink'
                : 'border-line bg-surface-2/60 text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            {t(key)}
            {id === 'moderation' && reports.length > 0 ? ` (${reports.length})` : ''}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="space-y-8">
          <ActivityPanel />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Ban size={14} strokeWidth={1.75} />
            {t('admin.statsBanned')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.banned ?? 0}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <ShieldCheck size={14} strokeWidth={1.75} />
            {t('admin.statsAdmins')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.admins ?? 0}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Users size={14} strokeWidth={1.75} />
            {t('admin.statsUsers')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.users ?? 0}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <UserCheck size={14} strokeWidth={1.75} />
            {t('admin.statsPosts')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.posts ?? 0}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <ImageIcon size={14} strokeWidth={1.75} />
            {t('admin.statsGallery')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.gallery ?? 0}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Trophy size={14} strokeWidth={1.75} />
            {t('admin.statsChallenges')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.activeChallenges ?? 0}
          </div>
        </div>
      </section>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-8">
          <UsersPanel notify={(kind, text) => setToast({ kind, text })} selfId={user?.id} />
        </div>
      )}

      {tab === 'moderation' && (
        <div className="space-y-8">

      {/* ---- Zgłoszenia treści (PR-S2) ---- */}
      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Flag size={16} className="text-accent" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">
            {t('admin.reportsTitle')}
          </h2>
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-ink-muted">{t('admin.reportsEmpty')}</p>
        ) : (
          <ul className="space-y-2">
            {reports.map((r) => {
              const isBusy = busy === `report:${r.post_id}`;
              return (
                <li
                  key={r.post_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface/70 p-3"
                >
                  <Link href={`/p/${r.post_id}`} className="group min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink group-hover:text-primary">
                      {r.caption || t('admin.reportNoCaption')}
                    </span>
                    <span className="block truncate font-mono text-[11px] text-ink-muted">
                      {t('admin.reportsCount', { n: r.count })}
                      {formatDate(r.last_at) && <span> · {formatDate(r.last_at)}</span>}
                      {r.reasons.length > 0 && <span> · {r.reasons.join(' / ')}</span>}
                    </span>
                  </Link>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => doReportAction(r.post_id, 'dismiss')}
                      disabled={isBusy}
                      className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink-muted transition hover:text-ink disabled:opacity-40"
                    >
                      {t('admin.reportDismiss')}
                    </button>
                    <button
                      type="button"
                      onClick={() => doReportAction(r.post_id, 'delete')}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                    >
                      {isBusy && <Loader2 size={11} className="animate-spin" />}
                      {t('admin.deletePost')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---- Wybrane prace (PR-O1) ---- */}
      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">
            {t('admin.curatedTitle')}
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-muted">
          {t('admin.curatedDesc')}
        </p>

        {curated.length === 0 ? (
          <p className="text-xs text-ink-muted">{t('admin.curatedEmpty')}</p>
        ) : (
          <ul className="space-y-2">
            {curated.map((c) => {
              const isBusy = busy === `curate:${c.id}`;
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface/70 p-3"
                >
                  <Link href={`/p/${c.id}`} className="group min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink group-hover:text-primary">
                      {c.caption || t('admin.reportNoCaption')}
                    </span>
                    <span className="block font-mono text-[11px] text-ink-muted">
                      {formatDate(c.curated_at)}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => doUncurate(c.id)}
                    disabled={isBusy}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[11px] text-ink-muted transition hover:text-ink disabled:opacity-40"
                  >
                    {isBusy && <Loader2 size={11} className="animate-spin" />}
                    {t('postCard.uncurate')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---- Lista banów ---- */}
      <section className="space-y-3 rounded-3xl border border-accent/30 bg-accent/[0.04] p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Ban size={16} className="text-accent" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">
            {t('admin.bannedList')}
          </h2>
        </div>

        {banned.length === 0 ? (
          <p className="text-xs text-ink-muted">{t('admin.noBanned')}</p>
        ) : (
          <ul className="space-y-2">
            {banned.map((b) => {
              const name = b.display_name ?? b.id;
              const isUnbanning = busy === `unban:${b.id}`;
              const date = formatDate(b.banned_at);
              return (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface/70 p-3"
                >
                  <Link
                    href={`/u/${b.id}`}
                    className="group flex min-w-0 items-center gap-2.5"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-xs text-white"
                      style={{
                        background: b.avatar_url
                          ? undefined
                          : 'linear-gradient(135deg, var(--c-accent), var(--c-primary))',
                      }}
                    >
                      {b.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={b.avatar_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initialOf(b.display_name)
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-ink group-hover:text-primary">
                          {name}
                        </span>
                        <BannedBadge size="xs" />
                      </span>
                      <span className="block truncate text-[11px] text-ink-muted">
                        {date && <span>{date}</span>}
                        {date && b.banned_reason && <span> · </span>}
                        {b.banned_reason}
                      </span>
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => doUnban(b)}
                    disabled={isUnbanning}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                  >
                    {isUnbanning ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <UserCheck size={11} strokeWidth={2} />
                    )}
                    {t('admin.unban')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
        </div>
      )}

      {tab === 'legal' && (
        <div className="space-y-8">
          <LegalPanel notify={(kind, text) => setToast({ kind, text })} />
        </div>
      )}

      {tab === 'content' && (
        <div className="space-y-8">
          <ContentPanel notify={(kind, text) => setToast({ kind, text })} />
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-8">
          <AnnouncementsPanel notify={(kind, text) => setToast({ kind, text })} />
        </div>
      )}

      {tab === 'contests' && (
        <div className="space-y-8">
          <ContestsPanel notify={(kind, text) => setToast({ kind, text })} />
        </div>
      )}

      {tab === 'editorial' && (
        <div className="space-y-8">

      {/* ---- Treści redakcyjne (zadanie tygodnia / miesiąca / wiadomość dnia) ---- */}
      <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Feather size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">
            {t('admin.editorialTitle')}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">
          {t('admin.editorialDesc')}
        </p>

        {!editorialLoaded && (
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Loader2 size={12} className="animate-spin" />
            {t('admin.loading')}
          </div>
        )}

        <div className="space-y-4">
          {EDITORIAL_KINDS.map((kind) => (
            <article
              key={kind}
              className="space-y-3 rounded-2xl border border-line bg-surface-2/40 p-4"
            >
              <h3 className="font-serif text-lg text-ink">
                {t(EDITORIAL_KIND_LABEL_KEY[kind])}
              </h3>

              <div className="grid gap-3 lg:grid-cols-2">
                {EDITORIAL_LANGUAGES.map((lang) => {
                  const key = `${kind}:${lang}`;
                  const draft =
                    editorialEdits[key] ?? { title: '', body: '' };
                  const busy = editorialBusy === key;
                  const entry = getEditorialEntry(editorial, kind, lang);
                  return (
                    <div
                      key={lang}
                      className="space-y-2 rounded-xl border border-line/60 bg-surface/60 p-3"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="plate-label">
                          {lang === 'pl'
                            ? t('admin.editorialLanguagePl')
                            : t('admin.editorialLanguageEn')}
                        </span>
                        {entry ? (
                          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">
                            {t('admin.editorialActive')}
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted/70">
                            {t('admin.editorialEmpty')}
                          </span>
                        )}
                      </div>

                      <label className="block space-y-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                          {t('admin.editorialTitleLabel')}
                        </span>
                        <input
                          value={draft.title}
                          onChange={(e) =>
                            setEditorialField(
                              kind,
                              lang,
                              'title',
                              e.target.value
                            )
                          }
                          maxLength={EDITORIAL_MAX_TITLE}
                          placeholder={t('admin.editorialTitlePlaceholder')}
                          className="w-full rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                          {t('admin.editorialBodyLabel')}
                        </span>
                        <textarea
                          value={draft.body}
                          onChange={(e) =>
                            setEditorialField(kind, lang, 'body', e.target.value)
                          }
                          rows={4}
                          maxLength={EDITORIAL_MAX_BODY}
                          placeholder={t('admin.editorialBodyPlaceholder')}
                          className="w-full resize-none rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-sm leading-relaxed text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                        />
                      </label>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleEditorialSave(kind, lang)}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                        >
                          {busy && (
                            <Loader2 size={11} className="animate-spin" />
                          )}
                          {busy
                            ? t('admin.editorialSaving')
                            : t('admin.editorialSave')}
                        </button>
                        {entry && (
                          <button
                            type="button"
                            onClick={() => handleEditorialClear(kind, lang)}
                            disabled={busy}
                            className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink-muted transition hover:bg-surface-2 disabled:opacity-40"
                          >
                            {t('admin.editorialClear')}
                          </button>
                        )}
                        <span className="font-mono text-[10px] text-ink-muted/70">
                          {draft.body.length}/{EDITORIAL_MAX_BODY}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>

        <p className="text-[11px] text-ink-muted/70">
          {t('admin.editorialFallbackHint')}
        </p>
      </section>
        </div>
      )}


      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={[
            'fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs ink-shadow-lg backdrop-blur-xl',
            toast.kind === 'ok'
              ? 'border-primary/40 bg-primary/15 text-ink'
              : 'border-accent/40 bg-accent/15 text-ink',
          ].join(' ')}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
