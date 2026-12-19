'use client';

import Link from 'next/link';
import { ArrowRight, Award, BarChart3, Flame, Images, Palette, Sparkles, Users } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { DiscordIcon } from '@/components/discord-sign-in';
import { DISCORD_INVITE } from '@/lib/discord';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

const SKILLS = [
  ['anatomy', 72], ['pose', 58], ['line', 84], ['color', 66], ['light', 77], ['detail', 49],
] as const;

/** Radar 6-osiowy rysowany ręcznie w SVG — makieta, nie dane użytkownika. */
function MockRadar() {
  const c = 100;
  const pt = (i: number, r: number) => {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    return `${(c + Math.cos(a) * r).toFixed(1)},${(c + Math.sin(a) * r).toFixed(1)}`;
  };
  const ring = (r: number) => SKILLS.map((_, i) => pt(i, r)).join(' ');
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
      {[25, 50, 75, 90].map((r) => (
        <polygon key={r} points={ring(r)} fill="none" stroke="var(--c-line)" strokeWidth="1" />
      ))}
      {SKILLS.map((_, i) => (
        <line key={i} x1={c} y1={c} x2={pt(i, 90).split(',')[0]} y2={pt(i, 90).split(',')[1]} stroke="var(--c-line)" />
      ))}
      <polygon
        points={SKILLS.map(([, v], i) => pt(i, (v / 100) * 90)).join(' ')}
        fill="var(--c-primary)"
        fillOpacity="0.35"
        stroke="var(--c-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const FEATURES: ReadonlyArray<{ icon: typeof Sparkles; t: TranslationKey; b: TranslationKey; wide?: boolean }> = [
  { icon: BarChart3, t: 'landing.f1t', b: 'landing.f1b', wide: true },
  { icon: Flame, t: 'landing.f2t', b: 'landing.f2b' },
  { icon: Sparkles, t: 'landing.f3t', b: 'landing.f3b' },
  { icon: Users, t: 'landing.f4t', b: 'landing.f4b', wide: true },
  { icon: Images, t: 'landing.f5t', b: 'landing.f5b' },
  { icon: Palette, t: 'landing.f6t', b: 'landing.f6b', wide: true },
];

const STEPS: ReadonlyArray<[TranslationKey, TranslationKey]> = [
  ['landing.s1t', 'landing.s1b'],
  ['landing.s2t', 'landing.s2b'],
  ['landing.s3t', 'landing.s3b'],
];

const btnPrimary =
  'inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:opacity-95';
const btnGhost =
  'inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-6 py-3 text-sm text-ink backdrop-blur-sm transition hover:border-primary/60 hover:text-primary';

/** Strona główna dla niezalogowanych: hero z makietą, bento funkcji, kroki, dwa atelier, CTA. */
export function Landing() {
  const { t } = useI18n();
  return (
    <div className="space-y-20 sm:space-y-28">
      {/* HERO */}
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-25 blur-3xl" style={{ background: 'var(--c-primary)' }} />
        <div aria-hidden className="pointer-events-none absolute -right-20 top-24 h-72 w-72 rounded-full opacity-20 blur-3xl" style={{ background: 'var(--c-accent)' }} />
        <div className="relative grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="lp-rise space-y-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              {t('landing.badge')}
            </p>
            <h1 className="font-serif text-5xl font-medium leading-[1.02] tracking-tight text-ink sm:text-6xl lg:text-7xl">
              {t('landing.title1')}
              <br />
              <SketchUnderline className="text-accent">{t('landing.title2')}</SketchUnderline>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">{t('landing.sub')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/register" className={btnPrimary}>
                {t('landing.start')}
                <ArrowRight size={15} strokeWidth={2} />
              </Link>
              <Link href="/login" className={btnGhost}>{t('landing.login')}</Link>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted/70">{t('landing.fine')}</p>
          </div>

          {/* Makieta produktu: karta radaru + pływające karty rangi i serii */}
          <div className="relative mx-auto w-full max-w-md lp-rise" style={{ animationDelay: '.15s' }} aria-hidden>
            <div className="ink-shadow-lg rounded-[1.6rem] border border-line bg-surface p-5 pt-8 sm:p-6 sm:pt-9">
              <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
                <span>{t('landing.mockAvg')}</span>
                <span className="text-primary">68 / 100</span>
              </div>
              <div className="h-56 sm:h-64"><MockRadar /></div>
              <div className="mt-3 grid grid-cols-3 gap-x-4 gap-y-2">
                {SKILLS.map(([k, v]) => (
                  <div key={k} className="space-y-1">
                    <div className="flex justify-between gap-1 font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                      <span className="truncate">{t(`skill.${k}` as TranslationKey)}</span><span className="shrink-0">{v}</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full" style={{ width: `${v}%`, background: 'linear-gradient(90deg, var(--c-primary), var(--c-accent))' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lp-float ink-shadow absolute -left-1 -top-6 flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 sm:-left-10" style={{ ['--r' as string]: '-4deg' }}>
              <Flame size={20} className="text-accent" strokeWidth={1.75} />
              <div>
                <p className="font-serif text-2xl leading-none text-ink">14</p>
                <p className="font-mono text-[9px] uppercase tracking-wider text-ink-muted">{t('landing.mockStreak')}</p>
              </div>
            </div>
            <div className="lp-float ink-shadow absolute -bottom-6 -right-3 flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 sm:-right-8" style={{ ['--r' as string]: '3deg', animationDelay: '-3s' }}>
              <Award size={20} className="text-primary" strokeWidth={1.75} />
              <div>
                <p className="text-xs font-medium text-ink">{t('landing.mockPost')}</p>
                <p className="font-mono text-[9px] uppercase tracking-wider text-ink-muted">✦ ❦ ✍ · {t('landing.mockPostMeta')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BENTO */}
      <section className="space-y-8">
        <div className="max-w-2xl space-y-3">
          <p className="eyebrow">{t('landing.featEyebrow')}</p>
          <h2 className="font-serif text-3xl tracking-tight text-ink sm:text-5xl">{t('landing.featTitle')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <article
                key={f.t}
                className={`card-atelier group flex flex-col gap-3 border border-line bg-surface/70 p-6 transition hover:-translate-y-1 hover:border-primary/40 ${f.wide ? 'lg:col-span-2' : ''}`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-white">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <h3 className="font-serif text-2xl leading-tight text-ink">{t(f.t)}</h3>
                <p className="max-w-lg text-sm leading-relaxed text-ink-muted">{t(f.b)}</p>
                <span className="display-serif mt-auto self-end text-5xl text-ink-muted/20">{String(i + 1).padStart(2, '0')}</span>
              </article>
            );
          })}
        </div>
      </section>

      {/* KROKI */}
      <section className="paper-section relative overflow-hidden rounded-[1.6rem] border border-line bg-surface p-6 sm:p-12">
        <p className="eyebrow">{t('landing.howEyebrow')}</p>
        <h2 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-5xl">{t('landing.howTitle')}</h2>
        <ol className="mt-10 grid gap-8 sm:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="space-y-2">
              <span className="display-serif text-6xl text-accent/60">{i + 1}</span>
              <h3 className="font-serif text-xl text-ink">{t(title)}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{t(body)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* DWA ATELIER */}
      <section className="space-y-6">
        <div className="space-y-2 text-center">
          <p className="eyebrow justify-center">{t('home.ateliersEyebrow')}</p>
          <h2 className="display-serif text-3xl text-ink sm:text-5xl">{t('home.ateliersTitle')}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['mentor', 'community'] as const).map((mode) => (
            <div key={mode} className="card-atelier paper-section space-y-3 border border-line bg-surface/70 p-7">
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">Atelier OS · {t(`workspace.${mode}.tag`)}</p>
              <h3 className="font-serif text-3xl text-ink">{t(`workspace.${mode}.name`)}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{t(`workspace.${mode}.desc`)}</p>
            </div>
          ))}
        </div>
        <p className="text-center font-serif text-lg italic text-ink">{t('home.ateliersNote')}</p>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden rounded-[1.6rem] border border-primary/30 p-8 text-center sm:p-16" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--c-primary) 16%, var(--c-surface)), color-mix(in srgb, var(--c-accent) 14%, var(--c-surface)))' }}>
        <h2 className="mx-auto max-w-2xl font-serif text-4xl tracking-tight text-ink sm:text-6xl">{t('landing.ctaTitle')}</h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-ink-muted">{t('landing.ctaBody')}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/register" className={btnPrimary}>
            {t('landing.start')}
            <ArrowRight size={15} strokeWidth={2} />
          </Link>
          <Link href="/login" className={btnGhost}>{t('landing.login')}</Link>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
        <Link href="/today" className="hover:text-ink">{t('today.footer')}</Link>
        <Link href="/showcase" className="hover:text-ink">{t('showcase.footer')}</Link>
        <Link href="/privacy" className="hover:text-ink">{t('landing.privacy')}</Link>
        <Link href="/terms" className="hover:text-ink">{t('landing.terms')}</Link>
        <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-ink">
          <DiscordIcon size={12} />
          Discord
        </a>
      </footer>
    </div>
  );
}
