'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { AdminBadge, BannedBadge } from '@/components/admin-badge';
import { useI18n } from '@/lib/i18n/context';
import {
  AdminOverviewBanned,
  AdminOverviewStats,
  AdminSearchResult,
  banUser,
  loadAdminOverview,
  unbanUser,
} from '@/lib/admin-client';

type Toast = { kind: 'ok' | 'error'; text: string };

function initialOf(name: string | null | undefined): string {
  return (name?.[0] ?? '?').toUpperCase();
}

export default function AdminPage() {
  const { isAdmin, loading: sessionLoading } = useSession();
  const { t, language } = useI18n();

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [banned, setBanned] = useState<AdminOverviewBanned[]>([]);
  const [search, setSearch] = useState<AdminSearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<string | null>(null);
  const [banReason, setBanReason] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);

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
    const q = query.trim();
    const data = await loadAdminOverview(q.length >= 2 ? q : undefined);
    if (!data) return false;
    setStats(data.stats ?? null);
    setBanned(data.banned ?? []);
    if (q.length >= 2) setSearch(data.search ?? []);
    return true;
  }, [query]);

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
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, sessionLoading]);

  // Wyszukiwarka z debounce 300 ms (min. 2 znaki — tak jak API).
  useEffect(() => {
    if (!isAdmin) return;
    const q = query.trim();
    if (q.length < 2) {
      setSearch([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      loadAdminOverview(q).then((data) => {
        if (cancelled) return;
        setSearch(data?.search ?? []);
        setSearching(false);
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isAdmin]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  async function doBan(target: {
    id: string;
    display_name: string | null;
  }): Promise<void> {
    const name = target.display_name ?? target.id;
    if (!window.confirm(t('admin.banConfirm', { name }))) return;
    setBusy(`ban:${target.id}`);
    const res = await banUser(target.id, banReason.trim() || undefined);
    setBusy(null);
    if (res.ok) {
      setBanTarget(null);
      setBanReason('');
      setToast({ kind: 'ok', text: t('admin.banSuccess') });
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

      <section className="grid gap-3 sm:grid-cols-3">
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
            <UserCheck size={14} strokeWidth={1.75} />
            {t('admin.statsPosts')}
          </div>
          <div className="mt-2 font-serif text-4xl font-medium text-ink">
            {stats?.posts ?? 0}
          </div>
        </div>
      </section>

      {/* ---- Wyszukiwarka kont ---- */}
      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="flex items-center gap-2">
          <Search size={16} className="text-primary" strokeWidth={1.75} />
          <h2 className="font-serif text-2xl text-ink">
            {t('admin.searchPlaceholder')}
          </h2>
        </div>

        <div className="relative">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.searchPlaceholder')}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 pr-10 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
          {searching && (
            <Loader2
              size={14}
              className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-ink-muted"
            />
          )}
        </div>

        {query.trim().length >= 2 && !searching && search.length === 0 && (
          <p className="text-xs text-ink-muted">{t('admin.noResults')}</p>
        )}

        {search.length > 0 && (
          <ul className="space-y-2">
            {search.map((r) => {
              const name = r.display_name ?? r.id;
              const isBanning = busy === `ban:${r.id}`;
              const isUnbanning = busy === `unban:${r.id}`;
              return (
                <li
                  key={r.id}
                  className="space-y-2 rounded-2xl border border-line bg-surface-2/40 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/u/${r.id}`}
                      className="group flex min-w-0 items-center gap-2.5"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-xs text-white"
                        style={{
                          background: r.avatar_url
                            ? undefined
                            : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                        }}
                      >
                        {r.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={r.avatar_url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initialOf(r.display_name)
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-ink group-hover:text-primary">
                            {name}
                          </span>
                          {r.is_admin && <AdminBadge size="xs" />}
                          {r.is_banned && <BannedBadge size="xs" />}
                        </span>
                        <span className="block font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
                          {r.id}
                        </span>
                      </span>
                    </Link>

                    <div className="flex shrink-0 items-center gap-2">
                      {r.is_banned ? (
                        <button
                          type="button"
                          onClick={() => doUnban(r)}
                          disabled={isUnbanning}
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                        >
                          {isUnbanning ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <UserCheck size={11} strokeWidth={2} />
                          )}
                          {t('admin.unban')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setBanTarget(r.id);
                            setBanReason('');
                          }}
                          disabled={r.is_admin || isBanning}
                          title={
                            r.is_admin ? t('admin.targetIsAdmin') : undefined
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-3 py-1.5 text-[11px] font-medium text-accent transition hover:bg-accent/20 disabled:opacity-40"
                        >
                          <Ban size={11} strokeWidth={2} />
                          {t('admin.ban')}
                        </button>
                      )}
                    </div>
                  </div>

                  {r.is_admin && (
                    <p className="text-[11px] text-ink-muted">
                      {t('admin.targetIsAdmin')}
                    </p>
                  )}

                  {banTarget === r.id && !r.is_admin && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                        placeholder={t('admin.banReasonPlaceholder')}
                        className="min-w-0 flex-1 rounded-xl border border-line bg-surface/80 px-3 py-1.5 text-xs text-ink outline-none placeholder:text-ink-muted/60 focus:border-accent/60"
                      />
                      <button
                        type="button"
                        onClick={() => doBan(r)}
                        disabled={isBanning}
                        className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                      >
                        {isBanning ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <Ban size={11} strokeWidth={2} />
                        )}
                        {t('common.confirm')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBanTarget(null);
                          setBanReason('');
                        }}
                        className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink-muted transition hover:bg-surface-2"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  )}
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

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={[
            'fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs shadow-2xl backdrop-blur-xl',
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
