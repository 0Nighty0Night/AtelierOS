'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { loadContests, type ContestListItem } from '@/lib/contests-client';
import { dailyPrompt, dayNumber, promptDate } from '@/lib/daily-prompt';
import { promptArt } from '@/lib/prompt-art';
import { ResultNote } from './conditions';
import { Poster, Podium } from './poster';
import '../works.css';

const DAY = 864e5;

/** The contest people can act on now, shown as a full-width poster with a live timeline. */
function Lead({ c, now }: { c: ContestListItem; now: number }) {
  const { language, t } = useI18n();
  const pl = language === 'pl';
  const [start, close, end] = [
    c.starts_at,
    c.submissions_end_at,
    c.voting_end_at,
  ].map(Date.parse);
  const at = (ms: number) =>
    Math.min(100, Math.max(0, ((ms - start) / (end - start)) * 100));
  const next =
    c.phase === 'upcoming' ? start : c.phase === 'open' ? close : end;
  const days = Math.max(0, Math.ceil((next - now) / DAY));
  const date = new Intl.DateTimeFormat(pl ? 'pl-PL' : 'en-GB', {
    day: 'numeric',
    month: 'long',
  });
  const until = {
    upcoming: pl ? 'do startu' : 'until it opens',
    open: pl ? 'na oddanie pracy' : 'left to enter',
    voting: pl ? 'do końca głosowania' : 'left to vote',
  }[c.phase as 'upcoming' | 'open' | 'voting'];
  const unit = pl
    ? days === 1
      ? 'dzień'
      : 'dni'
    : days === 1
      ? 'day'
      : 'days';
  const prizes = c.prizes.filter(Boolean);
  return (
    <article className="ct-lead">
      <div className="ct-cover">
        {c.cover_image ? (
          <img src={c.cover_image} alt="" referrerPolicy="no-referrer" />
        ) : (
          <img src={promptArt(dayNumber(new Date(c.starts_at))).src} alt="" />
        )}
      </div>
      <div className="ct-text">
        <p className="works-tag">{t(`contests.phase.${c.phase}`)}</p>
        <h2>
          <Link href={`/contests/${c.slug}`}>{c.title}</Link>
        </h2>
        <p className="ct-topic">{c.topic}</p>
        {c.tagline && <p>{c.tagline}</p>}
        <Link href={`/contests/${c.slug}`} className="works-cta">
          {c.phase === 'open'
            ? pl
              ? 'Oddaj pracę'
              : 'Enter your drawing'
            : pl
              ? 'Zobacz konkurs'
              : 'See the contest'}
          <ArrowRight size={16} />
        </Link>
      </div>
      <p className="ct-count">
        <strong>{days}</strong>
        <span>
          {unit} {until}
        </span>
      </p>
      <div className="ct-prize">
        <p className="works-tag">{pl ? 'Do wygrania' : 'To win'}</p>
        {prizes.length > 1 ? (
          <ol>
            {prizes.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
        ) : (
          <p>
            {prizes[0] ||
              c.prize ||
              (pl ? 'Miejsce na podium' : 'A place on the podium')}
          </p>
        )}
      </div>
      <ol
        className="ct-line"
        style={
          {
            '--now': `${at(now)}%`,
            '--close': `${at(close)}%`,
          } as CSSProperties
        }
      >
        <li>
          <time dateTime={c.starts_at}>{date.format(start)}</time>
          {pl ? 'Start' : 'Opens'}
        </li>
        <li>
          <time dateTime={c.submissions_end_at}>{date.format(close)}</time>
          {pl ? 'Koniec zgłoszeń' : 'Entries close'}
        </li>
        <li>
          <time dateTime={c.voting_end_at}>{date.format(end)}</time>
          {pl ? 'Koniec głosowania' : 'Voting ends'}
        </li>
      </ol>
      <p className="ct-how">
        {pl
          ? 'Każda osoba oddaje jedną pracę. Inni oceniają ją gwiazdkami od 1 do 5. Pełne zasady są na stronie konkursu.'
          : 'One drawing per person. Others rate it from 1 to 5 stars. The full rules are on the contest page.'}{' '}
        {c.entry_count > 0
          ? `${pl ? 'Prace w konkursie' : 'Entries so far'}: ${c.entry_count}.`
          : c.phase === 'open' &&
            (pl
              ? 'Nikt jeszcze nie oddał pracy, więc pierwsze miejsce w galerii jest wolne.'
              : 'Nobody has entered yet, so the first spot in the gallery is free.')}
      </p>
    </article>
  );
}

/** Recent daily subjects as practice before entering. */
function Warmup({ now }: { now: number }) {
  const { language } = useI18n();
  const pl = language === 'pl';
  const today = dayNumber(new Date(now));
  return (
    <section className="ct-warm">
      <header>
        <h2>{pl ? 'Rozgrzej rękę' : 'Warm up first'}</h2>
        <p>
          {pl
            ? 'Cztery krótkie tematy z ostatnich dni. Pięć minut na każdy wystarczy.'
            : 'Four short subjects from the last few days. Five minutes each is enough.'}
        </p>
      </header>
      <ul>
        {[0, 1, 2, 3].map((i) => {
          const iso = promptDate(today - i);
          const p = dailyPrompt(new Date(iso), language);
          const art = promptArt(today - i);
          return (
            <li key={iso} style={{ '--r': art.w / art.h } as CSSProperties}>
              <Link href={`/today?date=${iso}`} prefetch={false}>
                <img src={art.src} alt="" loading="lazy" decoding="async" />
                <strong>{p.subject}</strong>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function Contests() {
  const { language } = useI18n();
  const pl = language === 'pl';
  const [state, setState] = useState<{
    list: ContestListItem[] | null;
    now: number;
  } | null>(null);
  useEffect(() => {
    loadContests().then(({ data }) =>
      setState({ list: data?.contests ?? null, now: Date.now() })
    );
  }, []);
  const list = state?.list ?? [];
  const lead = list.find((c) => c.phase !== 'finished' && c.phase !== 'draft');
  const rest = list.filter((c) => c !== lead);
  return (
    <div className="works ct text-ink">
      <h1>{pl ? 'Konkursy' : 'Contests'}</h1>
      {!state ? (
        <p role="status">…</p>
      ) : !state.list ? (
        <p role="alert">
          {pl ? 'Nie udało się pobrać konkursów.' : 'Could not load contests.'}
        </p>
      ) : (
        <>
          {lead ? (
            <Lead c={lead} now={state.now} />
          ) : (
            <p className="ct-none">
              {pl
                ? 'Teraz nie trwa żaden konkurs. Rysuj codziennie, a na następny masz gotową rękę.'
                : 'No contest is running right now. Draw every day and you will be ready for the next one.'}
            </p>
          )}
          <Warmup now={state.now} />
          {rest.length > 0 && (
            <div className="salon">
              {rest.map((c) => (
                <article key={c.id} className="mb-12">
                  <Link
                    className="block hover:underline"
                    href={'/contests/' + c.slug}
                  >
                    <Poster c={c} compact />
                  </Link>
                  {c.phase === 'finished' &&
                    (c.winners.length ? (
                      <Podium c={c} entries={c.winners} />
                    ) : (
                      <ResultNote c={c} />
                    ))}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
