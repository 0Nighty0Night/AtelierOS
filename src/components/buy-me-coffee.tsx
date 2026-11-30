'use client';

import { useI18n } from '@/lib/i18n/context';

/**
 * Public BMC page for the project. Matches the slug from the official BMC
 * widget (`PeizuriArt`).
 */
const BMC_SLUG = 'PeizuriArt';
const BMC_URL = `https://www.buymeacoffee.com/${BMC_SLUG}`;

/**
 * Official Buy Me a Coffee button.
 *
 * Renderujemy statyczny obrazek z `img.buymeacoffee.com/button-api` zamiast
 * `<script>`-widgetu BMC (Next.js nie wykonuje surowego `<script>` w JSX —
 * trzeba by `next/script` + kontener + polling na globalu BMC, co jest kruche).
 *
 * Kolory 1:1 z widgetu: żółty `#FFDD00`, tekst `#000000`, font `Cookie`.
 * Etykieta jest tłumaczona w locie (API przyjmuje `text=` w query stringu),
 * więc EN pokazuje „Fund the developers", a PL „Wesprzyj twórców".
 * `next.config.ts` ma już allowlistę `img.buymeacoffee.com` w
 * `images.remotePatterns` — gdybyśmy kiedyś chcieli tu użyć `next/image`,
 * nie trzeba już nic zmieniać w configu.
 */
export function BuyMeACoffee({ className }: { className?: string }) {
  const { t } = useI18n();
  const label = t('support.button');

  const src =
    'https://img.buymeacoffee.com/button-api/' +
    `?text=${encodeURIComponent(label)}` +
    `&slug=${BMC_SLUG}` +
    '&button_colour=FFDD00&font_colour=000000&font_family=Cookie' +
    '&outline_colour=000000&coffee_colour=ffffff';

  return (
    <a
      href={BMC_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={['inline-block transition hover:opacity-90', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} height={40} />
    </a>
  );
}
