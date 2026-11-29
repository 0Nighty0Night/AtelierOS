'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AtSign,
  Award,
  Camera,
  Check,
  Flame,
  Loader2,
  Pencil,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { StatBar } from '@/components/stat-bar';
import { getRank } from '@/lib/ranks';
import { getStreakStatus } from '@/lib/streak';
import {
  ClientProfile,
  loadProfile,
  updateProfileFieldsInDb,
} from '@/lib/profile-client';
import { useSession } from '@/components/session-provider';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { Skill } from '@/lib/types';
import { emitProfileUpdated } from '@/lib/profile-avatar';
import {
  PostRecord,
  deletePost,
  loadMyPosts,
  timeAgo,
  updatePostCaption,
} from '@/lib/community-client';

const MAX_AVATAR_WIDTH = 400;
const MAX_BANNER_WIDTH = 1400;
const MAX_INPUT_SIZE = 20 * 1024 * 1024;

function fileToResizedDataUrl(
  file: File,
  maxWidth: number,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_INPUT_SIZE) {
      reject(new Error('Plik jest za duży (max 20 MB przed kompresją).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () =>
      reject(reader.error ?? new Error('Nie udało się odczytać pliku'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Nieprawidłowy plik obrazu'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas nie jest wspierany w tej przeglądarce'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage() {
  const { user } = useSession();

  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [skills, setSkills] = useState<Skill[]>(DEFAULT_SKILLS);
  const [loaded, setLoaded] = useState(false);

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [draftAvatar, setDraftAvatar] = useState<string | null>(null);
  const [draftBanner, setDraftBanner] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [myPosts, setMyPosts] = useState<PostRecord[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [savingPostId, setSavingPostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [postsError, setPostsError] = useState<string | null>(null);

  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  async function refreshProfile() {
    const p = await loadProfile();
    if (p) {
      setProfile(p);
      setSkills(p.skills);
    } else {
      setProfile(null);
    }
  }

  async function refreshPosts() {
    const posts = await loadMyPosts();
    setMyPosts(posts);
    setPostsLoading(false);
  }

  useEffect(() => {
    refreshProfile().finally(() => setLoaded(true));
    refreshPosts();
  }, []);

  function startEdit() {
    setDraftName(profile?.display_name ?? '');
    setDraftBio(profile?.bio ?? '');
    setDraftAvatar(profile?.avatar_url ?? null);
    setDraftBanner(profile?.banner_url ?? null);
    setEditing(true);
    setError(null);
  }

  function cancelEdit() {
    setEditing(false);
    setError(null);
  }

  async function pickFile(kind: 'avatar' | 'banner', files: FileList | null) {
    if (!files || !files.length) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) {
      setError('Wybrany plik nie jest obrazem.');
      return;
    }
    setError(null);
    try {
      const dataUrl = await fileToResizedDataUrl(
        file,
        kind === 'avatar' ? MAX_AVATAR_WIDTH : MAX_BANNER_WIDTH
      );
      if (kind === 'avatar') setDraftAvatar(dataUrl);
      else setDraftBanner(dataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się wczytać obrazu');
    }
    if (kind === 'avatar' && avatarInput.current) avatarInput.current.value = '';
    if (kind === 'banner' && bannerInput.current) bannerInput.current.value = '';
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const patch = {
        display_name: draftName.trim() ? draftName.trim() : null,
        bio: draftBio.trim() ? draftBio : null,
        avatar_url: draftAvatar,
        banner_url: draftBanner,
      };
      // Zapisz do bazy — RZUCA jeśli Supabase zwróciło błąd.
      await updateProfileFieldsInDb(patch);
      // Po zapisie pobieramy świeży stan z bazy (nie polegamy na lokalnym stanie).
      await refreshProfile();
      // Powiadamiamy nav, żeby od razu odświeżył avatar w rogu.
      emitProfileUpdated();
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się zapisać.');
    } finally {
      setSaving(false);
    }
  }

  function startEditPost(post: PostRecord) {
    setPostsError(null);
    setEditingPostId(post.id);
    setDraftCaption(post.caption ?? '');
  }

  function cancelEditPost() {
    setEditingPostId(null);
    setDraftCaption('');
    setPostsError(null);
  }

  async function savePostCaption(id: string) {
    setSavingPostId(id);
    setPostsError(null);
    try {
      await updatePostCaption(id, draftCaption);
      const trimmed = draftCaption.trim();
      setMyPosts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, caption: trimmed ? trimmed : null } : p
        )
      );
      setEditingPostId(null);
      setDraftCaption('');
    } catch (e) {
      setPostsError(
        e instanceof Error ? e.message : 'Nie udało się zapisać opisu.'
      );
    } finally {
      setSavingPostId(null);
    }
  }

  async function removePost(id: string) {
    if (
      !confirm(
        'Usunąć ten post? Zniknie ze społeczności i z Twojego profilu. Tej operacji nie da się cofnąć.'
      )
    ) {
      return;
    }
    setDeletingPostId(id);
    setPostsError(null);
    try {
      await deletePost(id);
      setMyPosts((prev) => prev.filter((p) => p.id !== id));
      if (editingPostId === id) cancelEditPost();
    } catch (e) {
      setPostsError(
        e instanceof Error ? e.message : 'Nie udało się usunąć posta.'
      );
    } finally {
      setDeletingPostId(null);
    }
  }

  const avg = skills.length
    ? Math.round(skills.reduce((a, s) => a + s.value, 0) / skills.length)
    : 0;
  const rank = getRank(avg);
  const streak = {
    count: profile?.streak_count ?? 0,
    lastDate: profile?.streak_last_date ?? '',
  };
  const streakStatus = getStreakStatus(streak);
  const streakLabel =
    streakStatus === 'active'
      ? 'dzień aktywny'
      : streakStatus === 'risk'
      ? 'utrzymaj serię'
      : streakStatus === 'broken'
      ? 'seria przerwana'
      : 'zacznij serię';
  const streakColor =
    streakStatus === 'active'
      ? 'var(--c-primary)'
      : streakStatus === 'risk'
      ? 'var(--c-accent)'
      : 'var(--c-ink-muted)';

  const email = user?.email ?? '';
  const emailPrefix = email.split('@')[0] ?? '';
  const displayName =
    (editing ? draftName.trim() : profile?.display_name ?? '') ||
    emailPrefix ||
    'Artysta';
  const initial = (displayName[0] ?? '?').toUpperCase();
  const bio = profile?.bio ?? '';
  const avatar = editing ? draftAvatar : profile?.avatar_url ?? null;
  const banner = editing ? draftBanner : profile?.banner_url ?? null;

  if (!loaded) {
    return <div className="text-sm text-ink-muted">Ładowanie profilu…</div>;
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          Moduł · 05
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          Profil
        </h1>
      </header>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
          <strong className="text-accent">Błąd:</strong> {error}
        </div>
      )}

      {/* Banner + Avatar (wspólny kontener, żeby awatar kotwiczył się do bannera) */}
      <section>
        <div className="relative">
          <div className="relative h-40 w-full overflow-hidden rounded-3xl border border-line sm:h-56">
            {banner ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={banner}
                alt="Banner profilu"
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background:
                    'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                }}
              />
            )}
            {editing && (
              <>
                <input
                  ref={bannerInput}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => pickFile('banner', e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => bannerInput.current?.click()}
                  className="absolute right-3 top-3 inline-flex items-center gap-2 rounded-full bg-canvas/85 px-3 py-1.5 text-xs text-ink backdrop-blur-sm transition hover:bg-canvas"
                >
                  <Camera size={14} strokeWidth={2} />
                  Zmień banner
                </button>
              </>
            )}
          </div>

          {/* Avatar — pozycjonowany względem kontenera bannera */}
          <div className="absolute -bottom-12 left-4 sm:-bottom-16 sm:left-6">
            <div className="relative">
              <div
                className="h-24 w-24 overflow-hidden rounded-full border-4 border-canvas bg-surface-2 sm:h-32 sm:w-32"
                style={
                  avatar
                    ? undefined
                    : {
                        background:
                          'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                      }
                }
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatar}
                    alt="Avatar profilu"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-serif text-4xl text-white sm:text-5xl">
                    {initial}
                  </div>
                )}
              </div>
              {editing && (
                <>
                  <input
                    ref={avatarInput}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => pickFile('avatar', e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInput.current?.click()}
                    className="absolute -right-1 bottom-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas text-ink ring-2 ring-primary/50 transition hover:bg-surface-2"
                    aria-label="Zmień avatar"
                  >
                    <Camera size={14} strokeWidth={2} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Name + email + Edit — odsunięte od bannera, poniżej wystającego awatara */}
        <div className="mt-16 flex flex-col items-start justify-between gap-3 sm:mt-20 sm:flex-row sm:items-end">
          <div className="min-w-0 space-y-1">
            {editing ? (
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={emailPrefix || 'Twoje imię'}
                className="w-full max-w-xs rounded-lg border border-line bg-surface-2/60 px-3 py-1.5 font-serif text-2xl text-ink outline-none focus:border-primary/60"
              />
            ) : (
              <h2 className="truncate font-serif text-3xl font-medium tracking-tight text-ink">
                {displayName}
              </h2>
            )}
            {email && (
              <p className="flex items-center gap-1.5 truncate text-xs text-ink-muted">
                <AtSign size={12} strokeWidth={1.75} className="shrink-0" />
                {email}
              </p>
            )}
          </div>

          {!editing ? (
            <button
              onClick={startEdit}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2"
            >
              <Pencil size={14} strokeWidth={1.75} />
              Edytuj profil
            </button>
          ) : (
            <div className="flex shrink-0 gap-2">
              <button
                onClick={cancelEdit}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2 disabled:opacity-40"
              >
                <X size={14} strokeWidth={2} />
                Anuluj
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Check size={14} strokeWidth={2.5} />
                )}
                {saving ? 'Zapisuję…' : 'Zapisz'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Bio */}
      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
          Bio
        </div>
        {editing ? (
          <textarea
            value={draftBio}
            onChange={(e) => setDraftBio(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="Opowiedz coś o swojej drodze artystycznej, stylu, inspiracjach…"
            className="w-full resize-none rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
            {bio || (
              <span className="text-ink-muted">
                Brak bio. Kliknij <strong>Edytuj profil</strong>, aby dodać.
              </span>
            )}
          </p>
        )}
      </section>

      {/* Stats: Ranga / Średnia / Seria */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Award size={14} strokeWidth={1.75} />
            Ranga
          </div>
          <div className="mt-2 font-serif text-2xl text-ink">{rank.name}</div>
          <div className="mt-1 text-xs text-ink-muted">{rank.description}</div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Target size={14} strokeWidth={1.75} />
            Średnia
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className="font-serif text-4xl font-medium"
              style={{
                background:
                  'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              {avg}
            </span>
            <span className="font-mono text-xs text-ink-muted">/ 100</span>
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Flame
              size={14}
              strokeWidth={1.75}
              style={{ color: streakColor }}
            />
            Seria dni
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-medium text-ink">
              {streak.count}
            </span>
            <span className="font-mono text-xs text-ink-muted">dni</span>
          </div>
          <div className="mt-1 text-xs" style={{ color: streakColor }}>
            {streakLabel}
          </div>
        </div>
      </section>

      {/* Skill bars */}
      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">Umiejętności</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            mentor · live
          </span>
        </div>
        <div className="space-y-6">
          {skills.map((s) => (
            <StatBar key={s.key} label={s.label} value={s.value} />
          ))}
        </div>
      </section>

      {/* Twoje posty — publikacje w społeczności */}
      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">Twoje posty</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {postsLoading
              ? 'wczytuję…'
              : `${myPosts.length} ${
                  myPosts.length === 1 ? 'publikacja' : 'publikacji'
                }`}
          </span>
        </div>

        {postsError && (
          <div className="mb-4 rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs leading-relaxed text-ink">
            <strong className="text-accent">Błąd:</strong> {postsError}
          </div>
        )}

        {postsLoading ? (
          <p className="text-sm text-ink-muted">Ładowanie postów…</p>
        ) : myPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface/40 px-6 py-10 text-center">
            <p className="font-serif text-lg text-ink">Nic jeszcze nie ma</p>
            <p className="mt-1 text-sm text-ink-muted">
              Dodaj pracę w zakładce{' '}
              <span className="text-ink">Społeczność</span>, żeby pojawiła się
              tutaj.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {myPosts.map((post) => {
              const isEditing = editingPostId === post.id;
              const isSaving = savingPostId === post.id;
              const isDeleting = deletingPostId === post.id;
              const busy = isSaving || isDeleting;

              return (
                <li
                  key={post.id}
                  className="rounded-2xl border border-line bg-surface-2/40 p-3"
                >
                  <div className="flex gap-3">
                    <Link
                      href={`/p/${post.id}`}
                      aria-label="Otwórz post"
                      className="shrink-0 transition hover:opacity-90"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.image_data}
                        alt={post.caption ?? 'Praca'}
                        loading="lazy"
                        decoding="async"
                        className="h-20 w-20 rounded-xl border border-line/60 object-cover"
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/p/${post.id}`}
                          className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted transition hover:text-ink"
                        >
                          {timeAgo(post.created_at)}
                        </Link>
                        {!isEditing && (
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => startEditPost(post)}
                              disabled={busy}
                              aria-label="Edytuj opis posta"
                              title="Edytuj opis"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                            >
                              <Pencil size={13} strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePost(post.id)}
                              disabled={busy}
                              aria-label="Usuń post"
                              title="Usuń post"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface/70 text-ink-muted transition hover:border-accent/50 hover:bg-accent/10 hover:text-accent disabled:opacity-40"
                            >
                              {isDeleting ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Trash2 size={13} strokeWidth={1.75} />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            value={draftCaption}
                            onChange={(e) => setDraftCaption(e.target.value)}
                            rows={3}
                            maxLength={500}
                            placeholder="Opis pracy (opcjonalny)…"
                            className="w-full resize-none rounded-xl border border-line bg-surface/80 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => savePostCaption(post.id)}
                              disabled={isSaving}
                              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-40"
                            >
                              {isSaving ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Check size={12} strokeWidth={2.5} />
                              )}
                              {isSaving ? 'Zapisuję…' : 'Zapisz'}
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditPost}
                              disabled={isSaving}
                              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-40"
                            >
                              <X size={12} strokeWidth={2} />
                              Anuluj
                            </button>
                          </div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted/70">
                            zdjęcie i ocena mentora pozostają bez zmian
                          </p>
                        </div>
                      ) : (
                        <Link href={`/p/${post.id}`} className="block">
                          <p className="line-clamp-3 break-words text-sm text-ink">
                            {post.caption || (
                              <span className="text-ink-muted">bez opisu</span>
                            )}
                          </p>
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
