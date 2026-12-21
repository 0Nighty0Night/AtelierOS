'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';
import { loadContests, type ContestListItem } from '@/lib/contests-client';
import { ResultNote } from './conditions';
import { Poster, Podium } from './poster';

export default function Contests() {
  const { language } = useI18n();
  const pl = language === 'pl';
  const [list, setList] = useState<ContestListItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadContests().then(({ data }) =>
      data ? setList(data.contests) : setFailed(true)
    );
  }, []);
  return (
    <div className="salon">
      <Link href="/">← Atelier OS</Link>
      <h1 className="my-8 font-serif text-6xl">
        {pl ? 'Konkursy' : 'Contests'}
      </h1>
      {failed ? (
        <p role="alert">
          {pl ? 'Nie udało się pobrać konkursów.' : 'Could not load contests.'}
        </p>
      ) : !list ? (
        <p role="status">…</p>
      ) : !list.length ? (
        <p>
          {pl
            ? 'Nie ma jeszcze opublikowanych konkursów.'
            : 'No published contests yet.'}
        </p>
      ) : (
        list.map((c) => (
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
        ))
      )}
    </div>
  );
}
