'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AtSign,
  Award,
  Camera,
  Check,
  Flame,
  Loader2,
  Pencil,
  Target,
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

  useEffect(() => {
    refreshProfile().finally(() => setLoaded(true));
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
    </div>
  );
}
