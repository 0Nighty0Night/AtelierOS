'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { fileToResizedDataUrl } from '@/lib/community-client';
import { GALLERY_IMAGE_MAX_CHARS } from '@/lib/constants';
import {
  loadContest,
  loadContestEntries,
  submitContestEntry,
  withdrawContestEntry,
  voteContestEntry,
  unvoteContestEntry,
  type ContestResult,
} from '@/lib/contests-client';
import { GalleryPicker } from '@/components/gallery-picker';
import { Conditions, feedback, ResultNote } from '../conditions';
import { Poster, Podium, Artwork } from '../poster';

type Detail = NonNullable<Awaited<ReturnType<typeof loadContest>>['data']>;
type Page = NonNullable<Awaited<ReturnType<typeof loadContestEntries>>['data']>;
const size = 12;

export default function Exhibition({ slug }: { slug: string }) {
  const { t, language } = useI18n();
  const tr = (pl: string, en: string) => (language === 'pl' ? pl : en);
  const [view, setView] = useState<{ detail: Detail; page: Page } | null>(null);
  const [revision, refresh] = useState(0);
  const [offset, setOffset] = useState(0);
  const [sort, setSort] = useState<Page['sort'] | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [image, setImage] = useState('');
  const [galleryId, setGalleryId] = useState('');
  const [picker, setPicker] = useState(false);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let current = true;
    async function read() {
      const info = await loadContest(slug);
      if (!current) return;
      const order =
        sort ??
        (info.data?.contest.results_state === 'final' ? 'top' : 'random');
      const works = await loadContestEntries(slug, order, offset, size);
      if (!current) return;
      if (!info.data?.contest || !works.data?.entries) {
        setView(null);
        setError(
          language === 'pl'
            ? 'Konkurs jest niedostępny.'
            : 'Contest unavailable.'
        );
      } else if (!works.data.entries.length && offset > 0) {
        setOffset(0);
        return;
      } else {
        setView({ detail: info.data, page: works.data });
        setError('');
      }
      setBusy(false);
    }
    void read();
    return () => {
      current = false;
    };
  }, [slug, sort, offset, revision, language]);
  function reload() {
    setBusy(true);
    refresh((n) => n + 1);
  }
  async function save(
    action: Promise<ContestResult>,
    success: string,
    reset = false
  ) {
    setBusy(true);
    setError('');
    setMessage('');
    const res = await action;
    if (!res.ok) {
      setBusy(false);
      setError(
        feedback(res.code, language === 'pl') ||
          res.error ||
          tr('Spróbuj ponownie.', 'Try again.')
      );
      notice.current?.scrollIntoView({ block: 'center' });
      return;
    }
    if (reset) {
      setImage('');
      setGalleryId('');
      setOffset(0);
      setSort('new');
    }
    setMessage(success);
    reload();
  }
  async function pick(file?: File) {
    setImage('');
    setGalleryId('');
    setError('');
    setMessage('');
    if (!file) return;
    setBusy(true);
    try {
      if (
        file.size > 15 * 1024 * 1024 ||
        !/^image\/(png|jpeg|webp)$/.test(file.type)
      )
        throw Error();
      const data = await fileToResizedDataUrl(file);
      if (data.length > GALLERY_IMAGE_MAX_CHARS) throw Error();
      setImage(data);
    } catch {
      setError(
        tr(
          'Nie udało się odczytać obrazu. Spróbuj mniejszego pliku JPG, PNG lub WebP.',
          'Cannot read image. Try a smaller JPG, PNG or WebP.'
        )
      );
    } finally {
      setBusy(false);
    }
  }
  const back = <Link href="/contests">← {tr('Konkursy', 'Contests')}</Link>;
  if (!view)
    return (
      <div className="salon">
        {back}
        <p role="status">{error || tr('Ładowanie…', 'Loading…')}</p>
        {error && <button onClick={reload}>{tr('Ponów', 'Retry')}</button>}
      </div>
    );
  const {
    detail: { contest: c, viewer: v, top3 },
    page,
  } = view;
  function remove(id: string) {
    if (
      window.confirm(
        tr(
          'Usunąć pracę z konkursu wraz z głosami?',
          'Remove this entry and all its votes?'
        )
      )
    )
      void save(
        withdrawContestEntry(id),
        tr('Praca usunięta.', 'Entry removed.')
      );
  }
  const date = new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (
    <div className="salon">
      <nav className="mb-5 flex justify-between">
        {back}
        {v.isAdmin && <Link href="/admin">Admin ↗</Link>}
      </nav>
      <Poster c={c} />
      <dl className="salon-dates">
        {[
          [tr('Start', 'Starts'), c.starts_at],
          [tr('Zgłoszenia do', 'Enter by'), c.submissions_end_at],
          [tr('Głosowanie do', 'Vote by'), c.voting_end_at],
        ].map(([label, iso]) => (
          <div key={label}>
            <dt className="salon-label">{label}</dt>
            <dd>
              <time dateTime={iso}>{date.format(new Date(iso))}</time>
            </dd>
          </div>
        ))}
      </dl>
      <p className="my-5 max-w-prose whitespace-pre-line">{c.description}</p>
      <Conditions c={c} v={v} />
      {c.rules && (
        <details className="mb-6">
          <summary className="cursor-pointer font-semibold">
            {tr('Zasady konkursu', 'Contest rules')}
          </summary>
          <p className="mt-3 whitespace-pre-line">{c.rules}</p>
        </details>
      )}
      {c.phase === 'draft' && (
        <strong>
          {tr(
            'Podgląd administratora · konkurs ukryty',
            'Admin preview · private draft'
          )}
        </strong>
      )}
      {!v.loggedIn && ['open', 'voting'].includes(c.phase) && (
        <Link
          className="salon-cta"
          href={'/login?next=' + encodeURIComponent('/contests/' + slug)}
        >
          {tr('Zaloguj się, by wziąć udział', 'Sign in to participate')} ↗
        </Link>
      )}
      {v.myEntryId && (
        <div>
          {v.myEntryDisqualified
            ? tr(
                'Twoja praca została zdyskwalifikowana. Sprawdź powód na karcie pracy.',
                'Your entry was disqualified. See the entry for details.'
              )
            : tr('Twoja praca jest w galerii.', 'Your work is in the gallery.')}
          {v.myStanding &&
            !v.myEntryDisqualified &&
            ['live', 'final'].includes(c.results_state) && (
              <strong className="block">
                {v.myStanding.rank
                  ? tr('Miejsce', 'Place') + ' · ' + v.myStanding.rank
                  : tr('Do progu brakuje ocen', 'Ratings short of threshold') +
                    ' · ' +
                    v.myStanding.votes_needed}
              </strong>
            )}{' '}
          {v.canWithdraw && (
            <button
              className="underline"
              disabled={busy}
              onClick={() => remove(v.myEntryId!)}
            >
              {tr('Wycofaj pracę', 'Withdraw entry')}
            </button>
          )}
        </div>
      )}
      {v.canSubmit && (
        <details className="salon-submit">
          <summary className="salon-cta">
            {tr('Zgłoś pracę', 'Enter your work')} ＋
          </summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!image || busy) return;
              const data = new FormData(e.currentTarget);
              void save(
                submitContestEntry(slug, {
                  title: String(data.get('title')),
                  note: String(data.get('note')),
                  ...(galleryId
                    ? { galleryItemId: galleryId }
                    : { imageData: image }),
                }),
                tr('Praca zgłoszona.', 'Entry submitted.'),
                true
              );
            }}
          >
            <p>
              {tr(
                'Jedna praca na osobę. Po wysłaniu będzie publiczna.',
                'One entry per person. Your submission will be public.'
              )}
            </p>
            <p>
              {t('contests.legalNotice')}{' '}
              <Link href="/terms" target="_blank" className="underline">
                {t('landing.terms')}
              </Link>
              .
            </p>
            {c.settings.anonymous_entries && (
              <p>
                {tr(
                  'Nie podpisuj pracy w tytule ani opisie.',
                  'Leave your name out of the title and note.'
                )}
              </p>
            )}
            {!c.settings.allow_withdraw && (
              <strong>
                {tr(
                  'Po publikacji nie można wycofać pracy.',
                  'You cannot withdraw after posting.'
                )}
              </strong>
            )}
            {c.settings.entry_source !== 'upload' && (
              <button
                type="button"
                className="justify-self-start underline"
                disabled={busy}
                onClick={() => setPicker(true)}
              >
                {tr('Wybierz z galerii', 'Choose from gallery')}
              </button>
            )}
            {c.settings.entry_source !== 'gallery' && (
              <label>
                JPG, PNG, WebP · 15 MB
                <input
                  key={galleryId}
                  required={!galleryId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={busy}
                  onChange={(e) => pick(e.target.files?.[0])}
                />
              </label>
            )}
            {image && (
              <img
                className="max-h-60"
                src={image}
                alt={tr('Podgląd', 'Preview')}
              />
            )}
            <label>
              {tr('Tytuł', 'Title')}
              <input name="title" maxLength={80} />
            </label>
            <label>
              {tr('O pracy', 'Artist note')}
              <textarea name="note" maxLength={500} />
            </label>
            <button className="salon-cta" disabled={busy || !image}>
              {tr('Opublikuj pracę', 'Publish entry')}
            </button>
          </form>
        </details>
      )}
      {picker && (
        <GalleryPicker
          open
          maxSelect={1}
          onClose={() => setPicker(false)}
          onSelect={([item]) => {
            if (item) {
              setGalleryId(item.id);
              setImage(item.dataUrl);
              setError('');
            }
          }}
        />
      )}
      <div ref={notice} role="status">
        {message}
      </div>
      {error && <p role="alert">{error}</p>}
      {c.scores_visible &&
      ['live', 'final'].includes(c.results_state) &&
      top3.length ? (
        <Podium c={c} entries={top3} />
      ) : (
        <ResultNote c={c} />
      )}
      <section aria-busy={busy} className="mt-10 border-t border-line pt-5">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-4xl">
            {tr('Galeria', 'Gallery')} · {page.total}
          </h2>
          {page.total > 0 && (
            <select
              aria-label={tr('Kolejność', 'Sort')}
              disabled={busy}
              value={page.sort}
              onChange={(e) => {
                setSort(e.target.value as Page['sort']);
                setOffset(0);
                reload();
              }}
            >
              <option value="random">{tr('Losowo', 'Random')}</option>
              <option value="new">{tr('Najnowsze', 'Newest')}</option>
              {c.scores_visible &&
                ['live', 'final'].includes(c.results_state) && (
                  <option value="top">
                    {tr('Najwyżej oceniane', 'Top rated')}
                  </option>
                )}
            </select>
          )}
        </div>
        {!page.total && <p>{tr('Nie ma jeszcze prac.', 'No entries yet.')}</p>}
        <div className="salon-grid">
          {page.entries.map((entry) => (
            <article key={entry.id}>
              <Artwork entry={entry} c={c} />
              <p className="whitespace-pre-line">{entry.note}</p>
              {entry.is_mine ? (
                <strong>{tr('Twoja praca', 'Your entry')}</strong>
              ) : (
                v.canVote &&
                !entry.disqualified && (
                  <fieldset
                    disabled={
                      busy ||
                      (!c.settings.allow_vote_change && !!entry.my_stars)
                    }
                  >
                    <legend>
                      {tr('Twoja ocena', 'Your rating')}{' '}
                      {entry.my_stars && entry.my_stars + '/5'}
                    </legend>
                    {!c.settings.allow_vote_change && (
                      <p className="text-sm">
                        {tr(
                          'Oceny nie można zmienić ani cofnąć.',
                          'Ratings cannot be changed or undone.'
                        )}
                      </p>
                    )}
                    <div className="flex flex-wrap">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          aria-label={n + '/5'}
                          aria-pressed={entry.my_stars === n}
                          onClick={() =>
                            (c.settings.allow_vote_change ||
                              window.confirm(
                                tr(
                                  'Zapisać ostateczną ocenę ',
                                  'Submit final rating of '
                                ) +
                                  n +
                                  '/5?'
                              )) &&
                            save(
                              voteContestEntry(entry.id, n),
                              tr('Zapisano ocenę.', 'Rating saved.')
                            )
                          }
                          className="grid size-11 place-items-center text-primary hover:scale-110"
                        >
                          <Star
                            size={24}
                            fill={
                              n <= (entry.my_stars ?? 0)
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </button>
                      ))}
                    </div>
                    {c.settings.allow_vote_change && entry.my_stars && (
                      <button
                        className="underline"
                        onClick={() =>
                          save(
                            unvoteContestEntry(entry.id),
                            tr('Cofnięto głos.', 'Vote removed.')
                          )
                        }
                      >
                        {tr('Cofnij głos', 'Undo vote')}
                      </button>
                    )}
                  </fieldset>
                )
              )}
              {v.isAdmin && (
                <button
                  disabled={busy}
                  className="mt-4 block underline"
                  onClick={() => remove(entry.id)}
                >
                  {tr('Usuń jako administrator', 'Remove as admin')}
                </button>
              )}
            </article>
          ))}
        </div>
        {page.total > size && (
          <div className="my-6 flex justify-between">
            <button
              disabled={busy || offset === 0}
              onClick={() => {
                setOffset(offset - size);
                reload();
              }}
            >
              ← {tr('Wstecz', 'Previous')}
            </button>
            <span>
              {offset / size + 1} / {Math.ceil(page.total / size)}
            </span>
            <button
              disabled={busy || page.nextOffset === null}
              onClick={() => {
                setOffset(page.nextOffset!);
                reload();
              }}
            >
              {tr('Dalej', 'Next')} →
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
