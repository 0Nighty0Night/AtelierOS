'use client';

import { useState } from 'react';
import { AtSign, Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { AdminBadge, BannedBadge } from '@/components/admin-badge';
import type { ClientProfile } from '@/lib/profile-client';
import type { PublicProfile } from '@/lib/community-client';
import {
  MEDIUM_OPTIONS,
  STYLE_OPTIONS,
  bannerPatternSize,
  bannerPatternStyle,
  findOption,
  optionLabel,
  ta,
  BannerPattern,
} from '@/lib/artistic-options';

type IdentityProfile = ClientProfile | PublicProfile;

function externalLinks(profile: IdentityProfile) {
  const out: { label: string; href: string }[] = [];
  // Tylko http(s): pole ustawia sam użytkownik, a link widzą inni
  // (javascript: / data: nie mogą trafić do href).
  if (profile.website_url && /^https?:\/\//i.test(profile.website_url)) {
    out.push({ label: '↗', href: profile.website_url });
  }
  if (profile.instagram_handle) {
    out.push({
      label: 'Instagram',
      href: `https://instagram.com/${profile.instagram_handle.replace(
        /^@/,
        ''
      )}`,
    });
  }
  if (profile.artstation_handle) {
    out.push({
      label: 'ArtStation',
      href: `https://www.artstation.com/${profile.artstation_handle.replace(
        /^@/,
        ''
      )}`,
    });
  }
  return out;
}

export function ProfileIdentity({
  profile,
  headerRight,
  handle,
}: {
  profile: IdentityProfile;
  headerRight?: React.ReactNode;
  /**
   * Stabilne ID konta (migracja 0013). Renderowane bezpośrednio przy nazwie
   * użytkownika — czyli w tym samym wierszu co `h1` (zawija się pod nim na
   * wąskich ekranach). Dzięki temu chip siedzi w bloku tożsamości, a nie
   * gdzieś pod kartą profilu. `null`/`undefined` → chip się nie pojawia,
   * więc komponent działa tak samo na bazach bez migracji.
   */
  handle?: string | null;
}) {
  const { language, t } = useI18n();
  const [handleCopied, setHandleCopied] = useState(false);

  async function copyHandle() {
    if (!handle) return;
    try {
      await navigator.clipboard.writeText(handle);
      setHandleCopied(true);
      setTimeout(() => setHandleCopied(false), 1800);
    } catch {
      // Brak Clipboard API (HTTP LAN, stara przeglądarka) — chip pozostaje
      // widoczny i zaznaczalny; kopiowanie jest tylko wygodą, nie funkcją.
    }
  }

  const accent = profile.profile_accent || '#c97a52';
  const pattern =
    (profile.profile_banner_pattern as BannerPattern) || 'none';
  const mediums = (profile.mediums ?? [])
    .map((id) => findOption(MEDIUM_OPTIONS, id))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const styles = (profile.styles ?? [])
    .map((id) => findOption(STYLE_OPTIONS, id))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const links = externalLinks(profile);
  const name = profile.display_name ?? t('common.artist');
  const initial = (profile.display_name?.[0] ?? '?').toUpperCase();

  const artistSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString(
        language === 'pl' ? 'pl-PL' : 'en-US',
        { month: 'long', year: 'numeric' }
      )
    : null;

  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface/70 backdrop-blur-sm">
      {/* Banner */}
      <div className="relative h-40 sm:h-56">
        {profile.banner_url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.banner_url}
              alt=""
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          </>
        ) : (
          <div
            className="h-full w-full"
            style={{
              backgroundColor: 'var(--c-surface-2)',
              color: `${accent}55`,
              backgroundImage: bannerPatternStyle(pattern),
              backgroundSize: bannerPatternSize(pattern),
            }}
          />
        )}

        {/* Top-right slot (customize/edit button, copy link, etc.) */}
        {headerRight && (
          <div className="absolute right-3 top-3">{headerRight}</div>
        )}

        {/* Commission badge */}
        {profile.open_for_commissions && (
          <span
            className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-medium text-white shadow"
            style={{ backgroundColor: accent }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            {ta(language, 'commissionsOpen')}
          </span>
        )}

        {/* Avatar */}
        <div className="absolute -bottom-10 left-4 sm:left-6">
          <span
            className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-canvas font-mono text-2xl text-white ink-shadow sm:h-24 sm:w-24"
            style={{
              background: profile.avatar_url
                ? undefined
                : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
            }}
          >
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="space-y-5 px-4 pb-6 pt-14 sm:px-6 sm:pt-16">
        <div className="space-y-1">
          {/*
            Nazwa + odznaki moderacji + handle w jednym wierszu. Chip siedzi
            bezpośrednio przy nazwie (na jej linii), więc trafia w miejsce
            „między nazwą użytkownika a zdjęciem profilowym" — nie jest już
            doklejony pod całą kartę. Na wąskich ekranach zawija się pod nazwę.
            Odznaki ADMIN / BAN są jedynym miejscem ich renderowania na
            profilu (nie dublujemy ich w rogu bannera).
          */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              {name}
            </h1>
            {profile.is_admin && <AdminBadge size="sm" />}
            {profile.is_banned && <BannedBadge size="sm" />}
            {handle && (
              <button
                type="button"
                onClick={copyHandle}
                title={handle}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] transition',
                  handleCopied
                    ? 'border-primary/60 bg-primary/10 text-primary'
                    : 'border-line bg-surface-2/40 text-ink-muted hover:border-primary/40 hover:text-ink',
                ].join(' ')}
              >
                {handleCopied ? (
                  <Check size={11} strokeWidth={2.5} />
                ) : (
                  <AtSign size={11} strokeWidth={2} className="text-primary" />
                )}
                <span className="tracking-[0.02em]">{handle}</span>
              </button>
            )}
          </div>
          {profile.tagline ? (
            <p className="text-sm italic text-ink-muted">{profile.tagline}</p>
          ) : (
            <p className="text-sm text-ink-muted/60">
              {ta(language, 'noTagline')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/80">
            {profile.location && <span>📍 {profile.location}</span>}
            {artistSince && (
              <span>{ta(language, 'artistSince', { date: artistSince })}</span>
            )}
            {profile.streak_count > 0 && (
              <span>
                🔥 {profile.streak_count} {ta(language, 'days')}
              </span>
            )}
          </div>
        </div>

        {profile.bio && (
          <p className="max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {profile.bio}
          </p>
        )}

        {links.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {links.map((l, i) => (
              <a
                key={i}
                href={l.href}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/40 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
              >
                {l.label}
              </a>
            ))}
          </div>
        )}

        {(mediums.length > 0 || styles.length > 0) && (
          <div className="grid gap-4 border-t border-line/60 pt-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                {ta(language, 'mediumsLabel')}
              </p>
              {mediums.length === 0 ? (
                <p className="text-xs text-ink-muted/60">
                  {ta(language, 'noMediums')}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {mediums.map((m) => (
                    <span
                      key={m.id}
                      className="rounded-full border border-line bg-surface-2/40 px-2.5 py-1 text-[11px] text-ink"
                    >
                      {optionLabel(m, language)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                {ta(language, 'stylesLabel')}
              </p>
              {styles.length === 0 ? (
                <p className="text-xs text-ink-muted/60">
                  {ta(language, 'noStyles')}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {styles.map((s) => (
                    <span
                      key={s.id}
                      className="rounded-full border border-line bg-surface-2/40 px-2.5 py-1 text-[11px] text-ink"
                    >
                      {optionLabel(s, language)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {profile.influences && (
          <div className="space-y-1.5 border-t border-line/60 pt-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {ta(language, 'influencesLabel')}
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
              {profile.influences}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
