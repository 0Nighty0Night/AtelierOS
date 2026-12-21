'use client';

import { useRef, useState } from 'react';
import { Check, Image as ImageIcon, Loader2, Save, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import type { ClientProfile, ProfileFieldsPatch } from '@/lib/profile-client';
import type { PostRecord } from '@/lib/community-client';
import { fileToResizedDataUrl } from '@/lib/community-client';
import {
  BANNER_PATTERNS,
  BannerPattern,
  DISPLAY_NAME_MAX_LENGTH,
  MEDIUM_OPTIONS,
  STYLE_OPTIONS,
  optionLabel,
  patternLabel,
  ta,
} from '@/lib/artistic-options';
import { SkillKey } from '@/lib/types';

const MAX_FEATURED = 3;

function pill(active: boolean): string {
  return [
    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition',
    active
      ? 'border-primary/60 bg-primary/10 text-primary'
      : 'border-line bg-surface-2/40 text-ink-muted hover:bg-surface-2/70 hover:text-ink',
  ].join(' ');
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
      {children}
    </span>
  );
}

export function ProfileCustomizer({
  profile,
  posts,
  onSave,
  onCancel,
}: {
  profile: ClientProfile;
  posts: PostRecord[];
  onSave: (patch: ProfileFieldsPatch) => Promise<void>;
  onCancel: () => void;
}) {
  const { language } = useI18n();

  // Nick (`profiles.display_name`). Wcześniej edytowalny w starym menu,
  // zniknął przy przeróbce na `ProfileCustomizer` — przywracamy go jako
  // pierwsze pole sekcji „Tożsamość", bo to najbardziej podstawowy element
  // profilu. Puste pole zapisujemy jako `null` (kolumna jest nullable), a UI
  // profilu pokazuje wtedy fallback `t('common.artist')` = „Artysta".
  const [displayName, setDisplayName] = useState(profile.display_name ?? '');
  const [tagline, setTagline] = useState(profile.tagline ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [website, setWebsite] = useState(profile.website_url ?? '');
  const [instagram, setInstagram] = useState(profile.instagram_handle ?? '');
  const [artstation, setArtstation] = useState(
    profile.artstation_handle ?? ''
  );
  const [mediums, setMediums] = useState<string[]>(profile.mediums ?? []);
  const [styles, setStyles] = useState<string[]>(profile.styles ?? []);
  const [influences, setInfluences] = useState(profile.influences ?? '');
  const [openForCommissions, setOpenForCommissions] = useState<boolean>(
    profile.open_for_commissions ?? false
  );
  const [accent, setAccent] = useState<string>(
    profile.profile_accent ?? '#c97a52'
  );
  const [pattern, setPattern] = useState<BannerPattern>(
    (profile.profile_banner_pattern as BannerPattern) ?? 'none'
  );
  const [pinnedPostId, setPinnedPostId] = useState<string>(
    profile.pinned_post_id ?? ''
  );
  const [featuredSkills, setFeaturedSkills] = useState<SkillKey[]>(
    (profile.featured_skill_keys as SkillKey[]) ?? []
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile.avatar_url
  );
  const [bannerUrl, setBannerUrl] = useState<string | null>(
    profile.banner_url
  );
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [bannerBusy, setBannerBusy] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  function toggleMedium(id: string) {
    setMediums((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }
  function toggleStyle(id: string) {
    setStyles((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }
  function toggleFeatured(key: SkillKey) {
    setFeaturedSkills((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= MAX_FEATURED) return prev;
      return [...prev, key];
    });
  }

  async function onAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    setError(null);
    try {
      const dataUrl = await fileToResizedDataUrl(file, 400, 0.85);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setAvatarBusy(false);
      if (avatarInput.current) avatarInput.current.value = '';
    }
  }

  async function onBannerChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerBusy(true);
    setError(null);
    try {
      const dataUrl = await fileToResizedDataUrl(file, 1600, 0.82);
      setBannerUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBannerBusy(false);
      if (bannerInput.current) bannerInput.current.value = '';
    }
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      // `maxLength` na inpucie blokuje przekroczenie limitu w UI, ale
      // sprawdzamy też programowo — wklejka ze schowka i autofill potrafią
      // obejść atrybut w niektórych przeglądarkach.
      const trimmedName = displayName.trim();
      if (trimmedName.length > DISPLAY_NAME_MAX_LENGTH) {
        throw new Error(
          ta(language, 'displayNameTooLong', {
            max: DISPLAY_NAME_MAX_LENGTH,
          })
        );
      }

      await onSave({
        display_name: trimmedName || null,
        tagline: tagline.trim() || null,
        location: location.trim() || null,
        // „mojastrona.pl” → „https://mojastrona.pl” (bez schematu link byłby względny).
        website_url: website.trim()
          ? /^https?:\/\//i.test(website.trim())
            ? website.trim()
            : `https://${website.trim()}`
          : null,
        instagram_handle: instagram.trim().replace(/^@/, '') || null,
        artstation_handle: artstation.trim().replace(/^@/, '') || null,
        mediums,
        styles,
        influences: influences.trim() || null,
        open_for_commissions: openForCommissions,
        profile_accent: accent.trim() || null,
        profile_banner_pattern: pattern,
        pinned_post_id: pinnedPostId || null,
        featured_skill_keys: featuredSkills,
        avatar_url: avatarUrl,
        banner_url: bannerUrl,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : ta(language, 'saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
            {ta(language, 'edit')}
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            {ta(language, 'customize')}
          </h1>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label={ta(language, 'close')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2/60 text-ink-muted transition hover:text-ink"
        >
          <X size={14} strokeWidth={2} />
        </button>
      </header>

      {/* ---- Presentation: banner, avatar, accent, pattern ---- */}
      <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-ink">
          {ta(language, 'sectionPresentation')}
        </h2>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionPresentationDesc')}
        </p>

        <div className="relative overflow-hidden rounded-2xl border border-line">
          {bannerUrl ? (
            <div className="relative h-32 sm:h-40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bannerUrl}
                alt=""
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
            </div>
          ) : (
            <div
              className="h-32 sm:h-40"
              style={{
                backgroundColor: 'var(--c-surface-2)',
                color: `${accent}44`,
              }}
            />
          )}
          <div className="absolute inset-x-0 bottom-3 flex items-center justify-between gap-2 px-3">
            <button
              type="button"
              onClick={() => bannerInput.current?.click()}
              disabled={bannerBusy}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-black/40 px-3 py-1.5 text-[11px] text-white backdrop-blur transition hover:bg-black/60 disabled:opacity-50"
            >
              {bannerBusy ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <ImageIcon size={11} strokeWidth={2} />
              )}
              {ta(language, 'uploadBanner')}
            </button>
            {bannerUrl && (
              <button
                type="button"
                onClick={() => setBannerUrl(null)}
                className="rounded-full bg-black/40 px-2.5 py-1 text-[11px] text-white/90 backdrop-blur transition hover:bg-black/60"
              >
                {ta(language, 'removeImage')}
              </button>
            )}
          </div>
          <input
            ref={bannerInput}
            type="file"
            accept="image/*"
            hidden
            onChange={onBannerChange}
          />
        </div>

        <div className="flex items-center gap-3">
          <span
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-lg text-white ring-2"
            style={{
              background: avatarUrl
                ? undefined
                : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
              boxShadow: `0 0 0 3px ${accent}`,
            }}
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              (displayName.trim()?.[0] ?? profile.display_name?.[0] ?? '?')
                .toUpperCase()
            )}
          </span>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => avatarInput.current?.click()}
              disabled={avatarBusy}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2 disabled:opacity-50"
            >
              {avatarBusy ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <ImageIcon size={11} strokeWidth={2} />
              )}
              {ta(language, 'uploadAvatar')}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl(null)}
                className="text-left text-[11px] text-ink-muted transition hover:text-ink"
              >
                {ta(language, 'removeImage')}
              </button>
            )}
            <input
              ref={avatarInput}
              type="file"
              accept="image/*"
              hidden
              onChange={onAvatarChange}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <FieldLabel>{ta(language, 'accentLabel')}</FieldLabel>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-2">
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-md border border-line bg-transparent"
              />
              <code className="font-mono text-xs uppercase text-ink-muted">
                {accent}
              </code>
            </div>
            <p className="text-[11px] text-ink-muted/70">
              {ta(language, 'accentDesc')}
            </p>
          </label>

          <div className="space-y-2">
            <FieldLabel>{ta(language, 'bannerPatternLabel')}</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {BANNER_PATTERNS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPattern(p.id)}
                  aria-pressed={pattern === p.id}
                  className={pill(pattern === p.id)}
                >
                  {patternLabel(p.id, language)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---- Identity ---- */}
      <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-ink">
          {ta(language, 'sectionIdentity')}
        </h2>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionIdentityDesc')}
        </p>

        {/* Nick — pierwsze pole sekcji, bo to najbardziej podstawowy element
            tożsamości. Wcześniej edytowalny w starym menu; po przeróbce na
            `ProfileCustomizer` zniknął i został przywrócony tutaj. */}
        <label className="block space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <FieldLabel>{ta(language, 'displayNameLabel')}</FieldLabel>
            <span className="font-mono text-[10px] tabular-nums text-ink-muted/70">
              {displayName.length}/{DISPLAY_NAME_MAX_LENGTH}
            </span>
          </div>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            placeholder={ta(language, 'displayNamePlaceholder')}
            autoComplete="nickname"
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
          <p className="text-[11px] text-ink-muted/70">
            {ta(language, 'displayNameHint')}
          </p>
        </label>

        <label className="block space-y-2">
          <FieldLabel>{ta(language, 'taglineLabel')}</FieldLabel>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            maxLength={120}
            placeholder={ta(language, 'taglinePlaceholder')}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2">
            <FieldLabel>{ta(language, 'locationLabel')}</FieldLabel>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={80}
              placeholder={ta(language, 'locationPlaceholder')}
              className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
            />
          </label>

          <label className="block space-y-2">
            <FieldLabel>{ta(language, 'websiteLabel')}</FieldLabel>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder={ta(language, 'websitePlaceholder')}
              className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
            />
          </label>

          <label className="block space-y-2">
            <FieldLabel>{ta(language, 'instagramLabel')}</FieldLabel>
            <input
              type="text"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder={ta(language, 'instagramPlaceholder')}
              className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
            />
          </label>

          <label className="block space-y-2">
            <FieldLabel>{ta(language, 'artstationLabel')}</FieldLabel>
            <input
              type="text"
              value={artstation}
              onChange={(e) => setArtstation(e.target.value)}
              placeholder={ta(language, 'artstationPlaceholder')}
              className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
            />
          </label>
        </div>
      </section>

      {/* ---- Craft ---- */}
      <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-ink">
          {ta(language, 'sectionCraft')}
        </h2>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionCraftDesc')}
        </p>

        <div className="space-y-2">
          <FieldLabel>{ta(language, 'mediumsLabel')}</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {MEDIUM_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMedium(m.id)}
                aria-pressed={mediums.includes(m.id)}
                className={pill(mediums.includes(m.id))}
              >
                {mediums.includes(m.id) && (
                  <Check size={11} strokeWidth={2.5} />
                )}
                {optionLabel(m, language)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <FieldLabel>{ta(language, 'stylesLabel')}</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleStyle(s.id)}
                aria-pressed={styles.includes(s.id)}
                className={pill(styles.includes(s.id))}
              >
                {styles.includes(s.id) && (
                  <Check size={11} strokeWidth={2.5} />
                )}
                {optionLabel(s, language)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ---- Influences ---- */}
      <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-ink">
          {ta(language, 'sectionInfluences')}
        </h2>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionInfluencesDesc')}
        </p>
        <textarea
          value={influences}
          onChange={(e) => setInfluences(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder={ta(language, 'influencesPlaceholder')}
          className="w-full resize-none rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
        />
      </section>

      {/* ---- Availability ---- */}
      <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-ink">
          {ta(language, 'sectionAvailability')}
        </h2>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionAvailabilityDesc')}
        </p>
        <button
          type="button"
          onClick={() => setOpenForCommissions((v) => !v)}
          aria-pressed={openForCommissions}
          className={[
            'flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition',
            openForCommissions
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : 'border-line bg-surface-2/40 hover:bg-surface-2/70',
          ].join(' ')}
        >
          <div>
            <p className="text-sm font-medium text-ink">
              {ta(language, 'openForCommissions')}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {ta(language, 'openForCommissionsDesc')}
            </p>
          </div>
          <span
            className={[
              'inline-flex h-6 w-11 items-center rounded-full border transition',
              openForCommissions
                ? 'border-emerald-500/60 bg-emerald-500'
                : 'border-line bg-surface-2',
            ].join(' ')}
          >
            <span
              className={[
                'mx-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                openForCommissions ? 'translate-x-5' : 'translate-x-0',
              ].join(' ')}
            />
          </span>
        </button>
      </section>

      {/* ---- Pinned post ---- */}
      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-ink">
          {ta(language, 'sectionPinned')}
        </h2>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionPinnedDesc')}
        </p>
        {posts.length === 0 ? (
          <p className="text-xs text-ink-muted">{ta(language, 'noPosts')}</p>
        ) : (
          <select
            value={pinnedPostId}
            onChange={(e) => setPinnedPostId(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-primary/60"
          >
            <option value="">{ta(language, 'pinnedNone')}</option>
            {posts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.caption?.trim() || `#${p.id.slice(0, 8)}`}
              </option>
            ))}
          </select>
        )}
      </section>

      {/* ---- Featured skills ---- */}
      <section className="space-y-3 rounded-3xl border border-line bg-surface/70 p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl text-ink">
            {ta(language, 'sectionFeaturedSkills')}
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {ta(language, 'featuredMax')}
          </span>
        </div>
        <p className="text-xs text-ink-muted">
          {ta(language, 'sectionFeaturedSkillsDesc')}
        </p>
        <div className="flex flex-wrap gap-2">
          {profile.skills.map((s) => {
            const active = featuredSkills.includes(s.key);
            const disabled =
              !active && featuredSkills.length >= MAX_FEATURED;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleFeatured(s.key)}
                disabled={disabled}
                aria-pressed={active}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition',
                  active
                    ? 'border-primary/60 bg-primary/10 text-primary'
                    : 'border-line bg-surface-2/40 text-ink-muted hover:bg-surface-2/70 hover:text-ink',
                  disabled ? 'cursor-not-allowed opacity-40' : '',
                ].join(' ')}
              >
                {active && <Check size={11} strokeWidth={2.5} />}
                {s.label}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-xs text-ink">
          <strong className="text-accent">{ta(language, 'saveError')}</strong>:{' '}
          {error}
        </div>
      )}

      <div className="sticky bottom-20 z-20 flex items-center justify-end gap-2 pt-2 sm:bottom-4">
        {saved && (
          <span className="mr-auto text-xs text-primary">
            {ta(language, 'saved')}
          </span>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-5 py-2.5 text-sm text-ink transition hover:bg-surface-2"
        >
          {ta(language, 'cancel')}
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {saving ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Save size={14} strokeWidth={2} />
          )}
          {saving ? ta(language, 'saving') : ta(language, 'save')}
        </button>
      </div>
    </div>
  );
}
