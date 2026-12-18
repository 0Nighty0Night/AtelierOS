'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Trash2, Sparkles } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { AdminBadge, BannedBadge } from '@/components/admin-badge';
import {
  adminAddNote,
  adminCreateAnnouncement,
  adminDeleteComment,
  adminDeletePost,
  adminRemoveAnnouncement,
  adminRemoveNote,
  adminToggleAnnouncement,
  banUser,
  deleteUserPosts,
  loadAdminActivity,
  loadAdminAnnouncements,
  loadAdminContent,
  loadAdminUserDetail,
  loadAdminUsers,
  setPostCurated,
  setUserAdmin,
  unbanUser,
  type AdminActionResult,
  type AdminAnnouncement,
  type AdminDay,
  type AdminFilter,
  type AdminLogEntry,
  type AdminUserDetail,
  type AdminUserRow,
} from '@/lib/admin-client';

type Notify = (kind: 'ok' | 'error', text: string) => void;

const card =
  'space-y-4 rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm sm:p-8';
const btn =
  'rounded-full border border-line bg-surface-2/60 px-3 py-1 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40';
const input =
  'w-full rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-sm text-ink outline-none focus:border-primary';

function useDate() {
  const { language } = useI18n();
  return (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleString(language === 'pl' ? 'pl-PL' : 'en-US', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
}

/** Słupki z liczbą na dzień — prosty wykres bez bibliotek. */
function Bars({ data, label }: { data: AdminDay[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((a, d) => a + d.n, 0);
  return (
    <div className="rounded-2xl border border-line bg-surface-2/40 p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
          {label}
        </span>
        <span className="font-serif text-2xl text-ink">{total}</span>
      </div>
      <div className="mt-3 flex h-16 items-end gap-1" aria-hidden>
        {data.map((d) => (
          <div
            key={d.day}
            title={`${d.day}: ${d.n}`}
            className="flex-1 rounded-sm bg-primary/70"
            style={{ height: `${Math.max(4, (d.n / max) * 100)}%`, opacity: d.n ? 1 : 0.25 }}
          />
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── Przegląd: wykresy + dziennik ─────────────────────

export function ActivityPanel() {
  const { t } = useI18n();
  const fmt = useDate();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadAdminActivity>>>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let off = false;
    loadAdminActivity().then((d) => {
      if (off) return;
      setData(d);
      setLoading(false);
    });
    return () => {
      off = true;
    };
  }, []);

  if (loading) return <Loader2 size={16} className="animate-spin text-ink-muted" />;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <Bars data={data?.signups ?? []} label={t('admin2.chartSignups')} />
        <Bars data={data?.posts ?? []} label={t('admin2.chartPosts')} />
      </div>

      <section className={card}>
        <h2 className="font-serif text-2xl text-ink">{t('admin2.logTitle')}</h2>
        {data?.logMissing ? (
          <p className="text-xs text-ink-muted">{t('admin2.migrationHint')}</p>
        ) : !data?.log.length ? (
          <p className="text-xs text-ink-muted">{t('admin2.logEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {data.log.map((e: AdminLogEntry) => (
              <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-sm">
                <span className="font-mono text-[11px] text-ink-muted">{fmt(e.created_at)}</span>
                <span className="font-medium text-ink">{e.admin_name ?? '—'}</span>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary">
                  {t(`admin2.action.${e.action}` as never) === `admin2.action.${e.action}`
                    ? e.action
                    : t(`admin2.action.${e.action}` as never)}
                </span>
                {e.target_name && <span className="text-ink-muted">→ {e.target_name}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ───────────────────────── Konta: katalog + kartoteka ───────────────────────

const FILTERS: AdminFilter[] = ['all', 'new', 'admins', 'banned', 'mentor', 'community'];

export function UsersPanel({ notify, selfId }: { notify: Notify; selfId: string | undefined }) {
  const { t } = useI18n();
  const fmt = useDate();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [size, setSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await loadAdminUsers(q, filter, page);
    if (d) {
      setRows(d.users);
      setTotal(d.total);
      setSize(d.pageSize);
    }
    setLoading(false);
  }, [q, filter, page]);

  useEffect(() => {
    const timer = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, q]);

  return (
    <section className={card}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          placeholder={t('admin.searchPlaceholder')}
          className={input}
        />
        <span className="shrink-0 font-mono text-[11px] text-ink-muted">
          {t('admin2.usersTotal', { n: total })}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              setFilter(f);
              setPage(0);
            }}
            className={`${btn} ${filter === f ? '!border-primary !bg-primary/15' : ''}`}
          >
            {t(`admin2.filter.${f}` as never)}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader2 size={16} className="animate-spin text-ink-muted" />
      ) : rows.length === 0 ? (
        <p className="text-xs text-ink-muted">{t('admin.noResults')}</p>
      ) : (
        <ul className="divide-y divide-line/60">
          {rows.map((u) => (
            <li key={u.id} className="py-2">
              <button
                type="button"
                onClick={() => setOpen(open === u.id ? null : u.id)}
                className="flex w-full items-center gap-3 text-left"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 text-sm text-ink">
                  {u.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (u.display_name?.[0] ?? '?').toUpperCase()
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm text-ink">
                    <span className="truncate">{u.display_name ?? u.id.slice(0, 8)}</span>
                    {u.is_admin && <AdminBadge />}
                    {u.is_banned && <BannedBadge />}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {u.workspace_mode ?? '—'} · {fmt(u.created_at)}
                  </span>
                </span>
              </button>
              {open === u.id && (
                <UserDetail
                  id={u.id}
                  isSelf={u.id === selfId}
                  notify={notify}
                  onChanged={load}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {total > size && (
        <div className="flex items-center justify-between">
          <button type="button" className={btn} disabled={page === 0} onClick={() => setPage(page - 1)}>
            ←
          </button>
          <span className="font-mono text-[11px] text-ink-muted">
            {page + 1} / {Math.ceil(total / size)}
          </span>
          <button
            type="button"
            className={btn}
            disabled={(page + 1) * size >= total}
            onClick={() => setPage(page + 1)}
          >
            →
          </button>
        </div>
      )}
    </section>
  );
}

function UserDetail({
  id,
  isSelf,
  notify,
  onChanged,
}: {
  id: string;
  isSelf: boolean;
  notify: Notify;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const fmt = useDate();
  const [d, setD] = useState<AdminUserDetail | null>(null);
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => loadAdminUserDetail(id).then(setD), [id]);
  useEffect(() => {
    let off = false;
    loadAdminUserDetail(id).then((x) => !off && setD(x));
    return () => {
      off = true;
    };
  }, [id]);

  async function run(fn: () => Promise<AdminActionResult>, okText: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const r = await fn();
    setBusy(false);
    notify(r.ok ? 'ok' : 'error', r.ok ? okText : (r.error ?? t('admin.actionError')));
    if (r.ok) {
      await load();
      onChanged();
    }
  }

  if (!d) return <Loader2 size={14} className="mt-3 animate-spin text-ink-muted" />;
  const p = d.profile;
  const name = p.display_name ?? p.id;

  return (
    <div className="mt-3 space-y-4 rounded-2xl border border-line bg-surface-2/40 p-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ['admin2.cntPosts', d.counts.posts],
            ['admin2.cntComments', d.counts.comments],
            ['admin2.cntGallery', d.counts.gallery],
            ['admin2.cntReports', d.counts.reportsAgainst],
          ] as const
        ).map(([k, n]) => (
          <div key={k}>
            <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink-muted">{t(k)}</dt>
            <dd className="font-serif text-2xl text-ink">{n}</dd>
          </div>
        ))}
      </dl>
      {p.bio && <p className="text-xs leading-relaxed text-ink-muted">{p.bio}</p>}
      {p.is_banned && (
        <p className="text-xs text-accent">
          {t('admin2.bannedSince', { date: fmt(p.banned_at) })}
          {p.banned_reason ? ` — ${p.banned_reason}` : ''}
        </p>
      )}

      {!isSelf && (
        <div className="flex flex-wrap items-center gap-2">
          {p.is_banned ? (
            <button
              type="button"
              disabled={busy}
              className={btn}
              onClick={() => run(() => unbanUser(id), t('admin.unbanSuccess'), t('admin.unbanConfirm', { name }))}
            >
              {t('admin.unban')}
            </button>
          ) : (
            !p.is_admin && (
              <>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('admin.banReasonPlaceholder')}
                  className={`${input} !w-56`}
                />
                <button
                  type="button"
                  disabled={busy}
                  className={`${btn} !border-accent/50 text-accent`}
                  onClick={() =>
                    run(() => banUser(id, reason.trim() || undefined), t('admin.banSuccess'), t('admin.banConfirm', { name }))
                  }
                >
                  {t('admin.ban')}
                </button>
              </>
            )
          )}
          {!p.is_banned && (
            <button
              type="button"
              disabled={busy}
              className={btn}
              onClick={() =>
                run(
                  () => setUserAdmin(id, !p.is_admin),
                  p.is_admin ? t('admin.revokeSuccess') : t('admin.grantSuccess'),
                  p.is_admin ? t('admin.revokeConfirm', { name }) : t('admin.grantConfirm', { name })
                )
              }
            >
              {p.is_admin ? t('admin.revokeAdmin') : t('admin.grantAdmin')}
            </button>
          )}
          {d.counts.posts > 0 && !p.is_admin && (
            <button
              type="button"
              disabled={busy}
              className={btn}
              onClick={() =>
                run(() => deleteUserPosts(id), t('admin2.postsWiped'), t('admin2.wipeConfirm', { name }))
              }
            >
              {t('admin2.wipePosts')}
            </button>
          )}
        </div>
      )}

      {d.bans.length > 0 && (
        <div>
          <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {t('admin2.banHistory')}
          </h3>
          <ul className="mt-1 space-y-0.5 text-xs text-ink-muted">
            {d.bans.map((b, i) => (
              <li key={i}>
                {fmt(b.created_at)} {b.reason ? `— ${b.reason}` : ''}{' '}
                {b.lifted_at ? `(${t('admin2.lifted')} ${fmt(b.lifted_at)})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
          {t('admin2.notes')}
        </h3>
        <ul className="mt-1 space-y-1">
          {d.notes.map((n) => (
            <li key={n.id} className="flex items-start gap-2 text-xs text-ink">
              <span className="min-w-0 flex-1">
                {n.body} <span className="text-ink-muted">· {fmt(n.created_at)}</span>
              </span>
              <button
                type="button"
                aria-label={t('admin2.delete')}
                className="shrink-0 text-ink-muted hover:text-accent"
                onClick={() => run(() => adminRemoveNote(n.id), t('admin2.deleted'))}
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('admin2.notePlaceholder')}
            className={input}
          />
          <button
            type="button"
            className={btn}
            disabled={busy || !note.trim()}
            onClick={async () => {
              await run(() => adminAddNote(id, note), t('admin2.noteSaved'));
              setNote('');
            }}
          >
            {t('admin2.add')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Treści: ostatnie posty i komentarze ──────────────

export function ContentPanel({ notify }: { notify: Notify }) {
  const { t } = useI18n();
  const fmt = useDate();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadAdminContent>>>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => loadAdminContent().then((d) => (setData(d), setLoading(false))), []);
  useEffect(() => {
    let off = false;
    loadAdminContent().then((d) => {
      if (off) return;
      setData(d);
      setLoading(false);
    });
    return () => {
      off = true;
    };
  }, []);

  async function run(fn: () => Promise<AdminActionResult>, okText: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    const r = await fn();
    notify(r.ok ? 'ok' : 'error', r.ok ? okText : (r.error ?? t('admin.actionError')));
    if (r.ok) load();
  }

  if (loading) return <Loader2 size={16} className="animate-spin text-ink-muted" />;

  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className="font-serif text-2xl text-ink">{t('admin2.recentPosts')}</h2>
        <ul className="divide-y divide-line/60">
          {(data?.posts ?? []).map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate text-ink">{p.caption || t('admin.reportNoCaption')}</p>
                <p className="font-mono text-[10px] text-ink-muted">
                  {p.author ?? '—'} · {fmt(p.created_at)}
                </p>
              </div>
              <button
                type="button"
                className={btn}
                title={p.curated_at ? t('postCard.uncurate') : t('admin2.curate')}
                onClick={() =>
                  run(() => setPostCurated(p.id, !p.curated_at), p.curated_at ? t('admin.uncurateSuccess') : t('admin2.curated'))
                }
              >
                <Sparkles size={12} className={p.curated_at ? 'text-primary' : ''} />
              </button>
              <button
                type="button"
                className={btn}
                aria-label={t('admin.deletePost')}
                onClick={() => run(() => adminDeletePost(p.id), t('admin2.deleted'), t('admin.deletePostConfirm'))}
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="font-serif text-2xl text-ink">{t('admin2.recentComments')}</h2>
        {!data?.comments.length ? (
          <p className="text-xs text-ink-muted">{t('admin2.none')}</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {data.comments.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-ink">{c.content}</p>
                  <p className="font-mono text-[10px] text-ink-muted">
                    {c.author ?? '—'} · {fmt(c.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  className={btn}
                  aria-label={t('admin2.delete')}
                  onClick={() => run(() => adminDeleteComment(c.id), t('admin2.deleted'), t('admin2.deleteCommentConfirm'))}
                >
                  <Trash2 size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ───────────────────────── Ogłoszenia ───────────────────────────────────────

export function AnnouncementsPanel({ notify }: { notify: Notify }) {
  const { t } = useI18n();
  const fmt = useDate();
  const [items, setItems] = useState<AdminAnnouncement[]>([]);
  const [missing, setMissing] = useState(false);
  const [msg, setMsg] = useState('');
  const [level, setLevel] = useState('info');
  const [hours, setHours] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => loadAdminAnnouncements().then((d) => d && (setItems(d.items), setMissing(d.missing))),
    []
  );
  useEffect(() => {
    let off = false;
    loadAdminAnnouncements().then((d) => {
      if (off || !d) return;
      setItems(d.items);
      setMissing(d.missing);
    });
    return () => {
      off = true;
    };
  }, []);

  async function run(fn: () => Promise<AdminActionResult>, okText: string) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    notify(r.ok ? 'ok' : 'error', r.ok ? okText : (r.error ?? t('admin.actionError')));
    if (r.ok) load();
    return r.ok;
  }

  return (
    <section className={card}>
      <h2 className="font-serif text-2xl text-ink">{t('admin2.annTitle')}</h2>
      <p className="text-xs text-ink-muted">{t('admin2.annDesc')}</p>
      {missing && <p className="text-xs text-accent">{t('admin2.migrationHint')}</p>}

      <div className="space-y-2">
        <textarea
          value={msg}
          maxLength={280}
          rows={2}
          onChange={(e) => setMsg(e.target.value)}
          placeholder={t('admin2.annPlaceholder')}
          className={input}
        />
        <div className="flex flex-wrap items-center gap-2">
          <select value={level} onChange={(e) => setLevel(e.target.value)} className={`${input} !w-auto`}>
            {['info', 'success', 'warning'].map((l) => (
              <option key={l} value={l}>
                {t(`admin2.level.${l}` as never)}
              </option>
            ))}
          </select>
          <input
            value={hours}
            inputMode="numeric"
            onChange={(e) => setHours(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={t('admin2.annHours')}
            className={`${input} !w-40`}
          />
          <span className="font-mono text-[10px] text-ink-muted">{msg.length}/280</span>
          <button
            type="button"
            disabled={busy || !msg.trim()}
            className={`${btn} ml-auto !bg-primary !text-white`}
            onClick={async () => {
              if (await run(() => adminCreateAnnouncement(msg, level, hours ? Number(hours) : undefined), t('admin2.annPublished'))) {
                setMsg('');
                setHours('');
              }
            }}
          >
            {t('admin2.annPublish')}
          </button>
        </div>
      </div>

      <ul className="divide-y divide-line/60">
        {items.map((a) => (
          <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
            <div className={`min-w-0 flex-1 ${a.active ? '' : 'opacity-50'}`}>
              <p className="text-ink">{a.message}</p>
              <p className="font-mono text-[10px] text-ink-muted">
                {t(`admin2.level.${a.level}` as never)} · {fmt(a.created_at)}
                {a.ends_at ? ` → ${fmt(a.ends_at)}` : ''}
              </p>
            </div>
            <button
              type="button"
              className={btn}
              onClick={() => run(() => adminToggleAnnouncement(a.id, !a.active), t('admin2.saved'))}
            >
              {a.active ? t('admin2.annOff') : t('admin2.annOn')}
            </button>
            <button
              type="button"
              className={btn}
              aria-label={t('admin2.delete')}
              onClick={() => run(() => adminRemoveAnnouncement(a.id), t('admin2.deleted'))}
            >
              <Trash2 size={12} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
