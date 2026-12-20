/* eslint-disable @next/next/no-img-element */
import { useI18n } from '@/lib/i18n/context';
import type { ContestSummary, ContestEntry } from '@/lib/contests';
import './salon.css';

export function Poster({
  c,
  compact = false,
}: {
  c: ContestSummary;
  compact?: boolean;
}) {
  const { language, t } = useI18n();
  const pl = language === 'pl';
  const Title = compact ? 'h2' : 'h1';
  return (
    <header className="salon-poster">
      <div>
        <p className="salon-label">
          {t(`contests.phase.${c.phase}`)} · {pl ? 'Prace' : 'Entries'}{' '}
          {c.entry_count}
        </p>
        <Title>
          {c.title}
          {compact ? ' ↗' : ''}
        </Title>
        <p className="font-serif text-2xl italic">{c.topic}</p>
        {c.tagline && <p className="mt-3">{c.tagline}</p>}
        {c.prize && (
          <p className="mt-5 border-t border-line pt-3">
            <strong>{pl ? 'Nagroda' : 'Prize'}</strong> · {c.prize}
          </p>
        )}
      </div>
      <div className="salon-art" aria-hidden>
        {c.cover_image ? (
          <img src={c.cover_image} alt="" referrerPolicy="no-referrer" />
        ) : (
          <div />
        )}
      </div>
    </header>
  );
}

export function Artwork({ entry }: { entry: ContestEntry }) {
  const { language } = useI18n();
  const name = entry.title || (language === 'pl' ? 'Bez tytułu' : 'Untitled');
  return (
    <figure>
      <img loading="lazy" src={entry.image} alt={name} />
      <figcaption className="py-3">
        <strong className="block font-serif text-2xl leading-tight">
          {name}
        </strong>
        {entry.author.display_name || '—'}
        {entry.avg_stars != null &&
          entry.vote_count !== null &&
          entry.vote_count > 0 && (
            <span className="block text-sm">
              ★ {entry.avg_stars.toFixed(2)} / 5 ·{' '}
              {language === 'pl' ? 'Głosy' : 'Votes'} {entry.vote_count}
            </span>
          )}
      </figcaption>
    </figure>
  );
}
export function Podium({ entries }: { entries: ContestEntry[] }) {
  const { language } = useI18n();
  return (
    <section className="my-10">
      <h2 className="font-serif text-4xl">Top 3</h2>
      <p className="mb-5 text-sm">
        {language === 'pl'
          ? 'O miejscu decyduje średnia skorygowana o liczbę głosów.'
          : 'Ranking adjusts the average for the number of votes.'}
      </p>
      <ol className="salon-top">
        {entries.map((entry, i) => (
          <li key={entry.id}>
            <span className="salon-rank">0{i + 1}</span>
            <Artwork entry={entry} />
          </li>
        ))}
      </ol>
    </section>
  );
}
