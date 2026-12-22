/* eslint-disable @next/next/no-img-element */
import { ReportLink } from '@/components/legal/report-link';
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

export function Artwork({
  entry,
  c,
}: {
  entry: ContestEntry;
  c: ContestSummary;
}) {
  const { language } = useI18n();
  const pl = language === 'pl';
  const name = entry.title || (language === 'pl' ? 'Bez tytułu' : 'Untitled');
  return (
    <figure>
      <img loading="lazy" src={entry.image} alt={name} />
      <figcaption className="py-3">
        <strong className="block font-serif text-2xl leading-tight">
          {name}
        </strong>
        {entry.anonymous
          ? pl
            ? 'Autor anonimowy'
            : 'Anonymous artist'
          : entry.author.display_name || '—'}
        {entry.disqualified ? (
          <strong className="block">
            {pl ? 'Dyskwalifikacja' : 'Disqualified'} ·{' '}
            {entry.disqualified_reason}
          </strong>
        ) : (
          <>
            {entry.award && (
              <strong className="block text-primary">{entry.award}</strong>
            )}
            {c.results_state === 'final' && entry.is_winner && entry.rank && (
              <strong className="block">
                {pl ? 'Miejsce' : 'Place'} {entry.rank}{' '}
                {c.prizes[entry.rank - 1] && '· ' + c.prizes[entry.rank - 1]}
              </strong>
            )}
            {['live', 'final'].includes(c.results_state) && (
              <>
                {entry.avg_stars != null &&
                  entry.vote_count !== null &&
                  entry.vote_count > 0 && (
                    <span className="block text-sm">
                      ★ {entry.avg_stars.toFixed(2)} / 5 ·{' '}
                      {language === 'pl' ? 'Głosy' : 'Votes'} {entry.vote_count}
                    </span>
                  )}
                {entry.rank !== null && entry.score !== null && (
                  <span className="block text-sm">
                    {pl ? 'Miejsce' : 'Rank'} {entry.rank} ·{' '}
                    {pl ? 'Wynik' : 'Score'} ·{' '}
                    {entry.score.toLocaleString(language, {
                      maximumFractionDigits: 4,
                    })}
                  </span>
                )}
                {!!entry.votes_needed && (
                  <strong className="block text-sm">
                    {c.results_state === 'final'
                      ? pl
                        ? 'Do progu zabrakło ocen'
                        : 'Ratings short of threshold'
                      : pl
                        ? 'Brakujące oceny do progu'
                        : 'Ratings needed to qualify'}{' '}
                    · {entry.votes_needed}
                  </strong>
                )}
              </>
            )}
          </>
        )}
        <ReportLink path={`/contests/${c.slug}#${entry.id}`} className="mt-2" />
      </figcaption>
    </figure>
  );
}
export function Podium({
  entries,
  c,
}: {
  entries: ContestEntry[];
  c: ContestSummary;
}) {
  const { language } = useI18n();
  return (
    <section className="my-10">
      <h2 className="font-serif text-4xl">
        Top {Math.min(3, c.winners_count)}
      </h2>
      <p className="mb-5 text-sm">
        {c.results_state === 'final'
          ? language === 'pl'
            ? 'Wyniki końcowe'
            : 'Final results'
          : language === 'pl'
            ? 'Aktualna klasyfikacja'
            : 'Live standings'}
        {c.winners_count > 3 &&
          (language === 'pl'
            ? ' · Pełny ranking w galerii konkursu'
            : ' · Full standings in the contest gallery')}
      </p>
      <ol className="salon-top">
        {entries.map((entry, i) => (
          <li key={entry.id}>
            <span className="salon-rank">0{i + 1}</span>
            <Artwork entry={entry} c={c} />
          </li>
        ))}
      </ol>
    </section>
  );
}
