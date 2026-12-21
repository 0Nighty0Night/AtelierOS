'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import type { ContestRules } from '@/lib/contests';
import type { ContestForm } from '@/lib/contests-client';

const input =
  'w-full rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-sm text-ink outline-none focus:border-primary';
const label = 'block space-y-1 text-xs text-ink-muted';
const hint = 'block text-[10px] leading-snug text-ink-muted/80';

type Set = <K extends keyof ContestForm>(k: K, v: ContestForm[K]) => void;

/** Zasady konkursu (snake_case z API) → pola formularza (camelCase). */
export function rulesToForm(r: ContestRules) {
  return {
    hideScores: r.hide_scores,
    rankingMethod: r.ranking_method,
    minVotesToWin: r.min_votes_to_win,
    winnersCount: r.winners_count,
    minEntries: r.min_entries,
    maxEntries: r.max_entries,
    entrantMinAccountDays: r.entrant_min_account_days,
    voterMinAccountDays: r.voter_min_account_days,
    entrySource: r.entry_source,
    allowWithdraw: r.allow_withdraw,
    votingAudience: r.voting_audience,
    allowVoteChange: r.allow_vote_change,
    anonymousEntries: r.anonymous_entries,
    resultsMode: r.results_mode,
    prizes: [...r.prizes],
  } satisfies Partial<ContestForm>;
}

/** Liczba całkowita z pola, przycięta do zakresu; puste pole → `min`. */
const intIn = (v: string, min: number, max: number) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-2xl border border-line/60 p-4">
      <legend className="px-1 font-serif text-sm text-ink">{title}</legend>
      {children}
    </fieldset>
  );
}

function Check({
  checked,
  onChange,
  text,
  help,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  text: string;
  help?: string;
}) {
  return (
    <label className="flex items-start gap-2 text-xs text-ink">
      <input type="checkbox" className="mt-0.5" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {text}
        {help && <span className={hint}>{help}</span>}
      </span>
    </label>
  );
}

function Choice<V extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: V;
  options: [V, string, string?][];
  onChange: (v: V) => void;
}) {
  return (
    <div className="space-y-1.5">
      {options.map(([v, text, help]) => (
        <label key={v} className="flex items-start gap-2 text-xs text-ink">
          <input type="radio" className="mt-0.5" name={name} checked={value === v} onChange={() => onChange(v)} />
          <span>
            {text}
            {help && <span className={hint}>{help}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

/**
 * Rozszerzone warunki konkursu: kto wygrywa, kto może startować i głosować,
 * kiedy i jak ogłaszamy wyniki. Każde pole ma krótkie wyjaśnienie „po co”.
 */
export function ContestRulesFields({ form, set, live }: { form: ContestForm; set: Set; live: boolean }) {
  const { t } = useI18n();
  const k = (key: string) => t(`contests.admin.${key}` as TranslationKey);

  const num = (field: 'minVotesToWin' | 'winnersCount' | 'minEntries' | 'entrantMinAccountDays' | 'voterMinAccountDays', min: number, max: number) => (
    <input
      type="number"
      inputMode="numeric"
      className={input}
      min={min}
      max={max}
      value={form[field]}
      onChange={(e) => set(field, intIn(e.target.value, min, max))}
    />
  );

  // pola nagród: zawsze tyle, ile nagradzanych miejsc
  const prizes = Array.from({ length: form.winnersCount }, (_, i) => form.prizes[i] ?? '');

  return (
    <div className="space-y-4">
      {live && <p className="rounded-xl border border-accent/50 px-3 py-2 text-xs text-accent">{k('liveWarn')}</p>}

      <Section title={k('secWin')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1 text-xs text-ink-muted">
            <span>{k('fRanking')}</span>
            <Choice
              name="rankingMethod"
              value={form.rankingMethod}
              onChange={(v) => set('rankingMethod', v)}
              options={[
                ['weighted', k('rankWeighted'), k('rankWeightedHint')],
                ['average', k('rankAverage'), k('rankAverageHint')],
                ['total', k('rankTotal'), k('rankTotalHint')],
              ]}
            />
          </div>
          <div className="space-y-3">
            <label className={label}>
              <span>{k('fMinVotes')}</span>
              {num('minVotesToWin', 0, 1000)}
              <span className={hint}>{k('fMinVotesHint')}</span>
            </label>
            <label className={label}>
              <span>{k('fWinners')}</span>
              {num('winnersCount', 1, 10)}
            </label>
            <label className={label}>
              <span>{k('fMinEntries')}</span>
              {num('minEntries', 0, 1000)}
              <span className={hint}>{k('fMinEntriesHint')}</span>
            </label>
          </div>
        </div>
      </Section>

      <Section title={k('secPrizes')}>
        <p className={hint}>{k('prizesHint')}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {prizes.map((p, i) => (
            <label key={i} className={label}>
              <span>{t('contests.admin.prizePlace', { n: i + 1 })}</span>
              <input
                className={input}
                maxLength={200}
                value={p}
                onChange={(e) => {
                  const next = [...prizes];
                  next[i] = e.target.value;
                  set('prizes', next);
                }}
              />
            </label>
          ))}
        </div>
      </Section>

      <Section title={k('secEntry')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            <label className={label}>
              <span>{k('fMaxEntries')}</span>
              <input
                type="number"
                inputMode="numeric"
                className={input}
                min={1}
                max={100000}
                value={form.maxEntries ?? ''}
                placeholder={k('noLimit')}
                onChange={(e) => set('maxEntries', e.target.value === '' ? null : intIn(e.target.value, 1, 100000))}
              />
              <span className={hint}>{k('fMaxEntriesHint')}</span>
            </label>
            <label className={label}>
              <span>{k('fEntrantDays')}</span>
              {num('entrantMinAccountDays', 0, 3650)}
              <span className={hint}>{k('accountDaysHint')}</span>
            </label>
          </div>
          <div className="space-y-3">
            <div className="space-y-1 text-xs text-ink-muted">
              <span>{k('fEntrySource')}</span>
              <Choice
                name="entrySource"
                value={form.entrySource}
                onChange={(v) => set('entrySource', v)}
                options={[
                  ['any', k('srcAny')],
                  ['gallery', k('srcGallery'), k('srcGalleryHint')],
                  ['upload', k('srcUpload'), k('srcUploadHint')],
                ]}
              />
            </div>
            <Check checked={form.allowWithdraw} onChange={(v) => set('allowWithdraw', v)} text={k('fAllowWithdraw')} help={k('fAllowWithdrawHint')} />
          </div>
        </div>
      </Section>

      <Section title={k('secVoting')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="space-y-1 text-xs text-ink-muted">
              <span>{k('fAudience')}</span>
              <Choice
                name="votingAudience"
                value={form.votingAudience}
                onChange={(v) => set('votingAudience', v)}
                options={[
                  ['everyone', k('audEveryone')],
                  ['entrants', k('audEntrants'), k('audEntrantsHint')],
                ]}
              />
            </div>
            <label className={label}>
              <span>{k('fVoterDays')}</span>
              {num('voterMinAccountDays', 0, 3650)}
              <span className={hint}>{k('accountDaysHint')}</span>
            </label>
          </div>
          <div className="space-y-3">
            <Check checked={form.hideScores} onChange={(v) => set('hideScores', v)} text={k('fHideScores')} help={k('fHideScoresHint')} />
            <Check checked={form.anonymousEntries} onChange={(v) => set('anonymousEntries', v)} text={k('fAnonymous')} help={k('fAnonymousHint')} />
            <Check checked={form.allowVoteChange} onChange={(v) => set('allowVoteChange', v)} text={k('fVoteChange')} help={k('fVoteChangeHint')} />
          </div>
        </div>
      </Section>

      <Section title={k('secResults')}>
        <Choice
          name="resultsMode"
          value={form.resultsMode}
          onChange={(v) => set('resultsMode', v)}
          options={[
            ['auto', k('resAuto'), k('resAutoHint')],
            ['manual', k('resManual'), k('resManualHint')],
          ]}
        />
      </Section>
    </div>
  );
}
