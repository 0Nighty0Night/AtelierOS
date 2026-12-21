import type { ContestDetail, ContestSummary } from '@/lib/contests';
import type { ContestViewer } from '@/lib/contests-client';
import { useI18n } from '@/lib/i18n/context';

export function feedback(code: string | null | undefined, pl: boolean) {
  const messages: Record<string, string[]> = {
    contest_full: [
      'Wszystkie miejsca są zajęte.',
      'All entry slots are taken.',
    ],
    account_too_new: [
      'Twoje konto nie ma jeszcze wymaganego stażu.',
      'Your account is too new.',
    ],
    entrants_only: [
      'Głosować mogą tylko osoby z ważnym zgłoszeniem.',
      'Only people with a valid entry can vote.',
    ],
    entry_source: [
      'Wybierz źródło pracy zgodne z zasadami.',
      'Choose an entry source allowed by the rules.',
    ],
    entry_disqualified: ['Praca zdyskwalifikowana.', 'Entry disqualified.'],
    vote_locked: ['Ta ocena jest ostateczna.', 'This rating is final.'],
  };
  return messages[code ?? '']?.[pl ? 0 : 1];
}

export function Conditions({ c, v }: { c: ContestDetail; v: ContestViewer }) {
  const pl = useI18n().language === 'pl';
  const r = c.settings;
  const method = {
    weighted: pl ? 'Średnia ważona' : 'Weighted average',
    average: pl ? 'Średnia ocen' : 'Average rating',
    total: pl ? 'Suma gwiazdek' : 'Total stars',
  }[r.ranking_method];
  const source = {
    gallery: pl ? 'Tylko z własnej galerii' : 'Your gallery only',
    upload: pl ? 'Tylko nowy plik' : 'File upload only',
    any: pl ? 'Plik lub praca z galerii' : 'File or gallery entry',
  }[r.entry_source];
  const age = (days: number) =>
    days > 0 && (
      <p>
        {pl ? 'Minimalny staż konta w dniach' : 'Minimum account age in days'} ·{' '}
        {days}
      </p>
    );
  return (
    <section className="mb-6 border-y border-line py-4">
      <h2 className="font-serif text-3xl">
        {pl ? 'Warunki wygranej' : 'How to win'}
      </h2>
      <dl className="salon-dates">
        {[
          [
            pl ? 'Minimum ocen na pracę' : 'Minimum ratings per entry',
            Math.max(1, r.min_votes_to_win),
          ],
          [pl ? 'Nagradzane miejsca' : 'Winning places', c.winners_count],
          [pl ? 'Wynik' : 'Score', method],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="salon-label">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {r.min_entries > 0 && (
        <p className="mt-3">
          {pl
            ? 'Minimum ważnych prac do przyznania nagród'
            : 'Minimum valid entries for prizes'}{' '}
          · {r.min_entries}
        </p>
      )}
      {c.prizes.slice(0, c.winners_count).map(
        (prize, i) =>
          prize && (
            <p key={i} className="mt-2">
              <strong>
                {pl ? 'Miejsce' : 'Place'} {i + 1}
              </strong>{' '}
              · {prize}
            </p>
          )
      )}
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">
          {pl ? 'Zgłoszenia, głosowanie i remisy' : 'Entries, voting and ties'}
        </summary>
        <div className="salon-grid mt-4 text-sm">
          <div>
            <h3 className="font-bold">
              {pl ? 'Jedna praca na osobę' : 'One entry per person'}
            </h3>
            {source}
            {r.max_entries && (
              <p>
                {pl ? 'Zajęte miejsca' : 'Slots taken'} · {c.entry_count}/
                {r.max_entries}
              </p>
            )}
            {age(r.entrant_min_account_days)}
            <p>
              {r.allow_withdraw
                ? pl
                  ? 'Pracę można wycofać do końca naboru.'
                  : 'You can withdraw before submissions close.'
                : pl
                  ? 'Nie można wycofać pracy.'
                  : 'Entries cannot be withdrawn.'}
            </p>
            {r.anonymous_entries && (
              <p>
                {pl
                  ? 'Nazwy autorów są ukryte do końca głosowania.'
                  : 'Author names stay hidden until voting ends.'}
              </p>
            )}
          </div>
          <div>
            <h3 className="font-bold">
              {pl ? 'Oceny od 1 do 5' : 'Ratings from 1 to 5'}
            </h3>
            {r.voting_audience === 'entrants'
              ? feedback('entrants_only', pl)
              : pl
                ? 'Głosować mogą zalogowani.'
                : 'Sign in to vote.'}
            {age(r.voter_min_account_days)}
            <p>
              {pl
                ? 'Jedna ocena na pracę. Nie oceniasz własnej.'
                : 'One rating per entry. You cannot rate your own.'}
            </p>
            {r.allow_vote_change
              ? pl
                ? 'Ocenę możesz zmienić lub cofnąć.'
                : 'You can change or undo ratings.'
              : feedback('vote_locked', pl)}
          </div>
          <div>
            <h3 className="font-bold">{method}</h3>
            {r.ranking_method === 'weighted' && (
              <p>
                {pl
                  ? 'Do średniej każdej pracy doliczamy trzy neutralne oceny po 3★.'
                  : 'We include three neutral 3★ ratings in each average.'}
              </p>
            )}
            <p>
              {pl
                ? 'Przy remisie liczy się więcej ocen, potem wcześniejsze zgłoszenie.'
                : 'Ties favour more ratings, then earlier submission.'}
            </p>
            {r.hide_scores && (
              <p>
                {pl
                  ? 'Oceny pozostają ukryte do ogłoszenia wyników.'
                  : 'Ratings stay hidden until results are announced.'}
              </p>
            )}
            {r.results_mode === 'manual'
              ? pl
                ? 'Wyniki ogłosi organizator.'
                : 'The organiser will announce results.'
              : pl
                ? 'Wyniki pojawią się po głosowaniu.'
                : 'Results appear when voting ends.'}
          </div>
        </div>
      </details>
      {feedback(v.submitBlock, pl) && (
        <p className="mt-3">
          {pl ? 'Zgłoszenia' : 'Entries'} · {feedback(v.submitBlock, pl)}
        </p>
      )}
      {feedback(v.voteBlock, pl) && (
        <p className="mt-3">
          {pl ? 'Głosowanie' : 'Voting'} · {feedback(v.voteBlock, pl)}
        </p>
      )}
    </section>
  );
}

export function ResultNote({ c }: { c: ContestSummary }) {
  const pl = useI18n().language === 'pl';
  const note = {
    hidden: pl
      ? 'Głosowanie w ciemno. Ranking pojawi się po ogłoszeniu wyników.'
      : 'Blind voting. Rankings appear when results are announced.',
    pending: pl
      ? 'Głosowanie zakończone. Czekamy na ogłoszenie wyników.'
      : 'Voting closed. Results are awaiting approval.',
    void: pl
      ? 'Za mało ważnych zgłoszeń. Konkurs zakończył się bez zwycięzców.'
      : 'Too few valid entries. No winners this time.',
    final: pl
      ? 'Żadna praca nie zdobyła wymaganej liczby ocen. Nie przyznano nagród.'
      : 'No entry reached the rating threshold. No prizes awarded.',
    live: c.entry_count
      ? pl
        ? 'Żadna praca nie osiągnęła jeszcze progu ocen.'
        : 'No entry has reached the rating threshold yet.'
      : null,
  }[c.results_state];
  return note ? (
    <p className="my-6 border-l-2 border-primary pl-4">{note}</p>
  ) : null;
}
