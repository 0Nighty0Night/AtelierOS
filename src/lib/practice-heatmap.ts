/** Siatka „rok w kratkach": 53 tygodnie × 7 dni (pon–nd), poziom 0–4 z minut dnia. */
export interface HeatCell {
  date: string; // YYYY-MM-DD
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

export function levelFor(minutes: number): HeatCell['level'] {
  if (minutes <= 0) return 0;
  if (minutes < 15) return 1;
  if (minutes < 30) return 2;
  if (minutes < 60) return 3;
  return 4;
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * `today` jako 'YYYY-MM-DD' (lokalny dzień użytkownika — ten sam format co
 * `todayIso`). Obliczenia w UTC na datach bez godzin, więc DST nie przesuwa dni.
 * Zwraca tygodnie (kolumny) od najstarszego; ostatni tydzień kończy się w niedzielę
 * po `today` (komórki po `today` mają `future: true`).
 */
export function buildYearGrid(
  sessions: { date: string; minutes: number }[],
  today: string
): HeatCell[][] {
  const [y, m, d] = today.split('-').map(Number);
  const todayMs = Date.UTC(y, m - 1, d);
  const dow = (new Date(todayMs).getUTCDay() + 6) % 7; // 0 = poniedziałek
  const lastMonday = todayMs - dow * 864e5;
  const start = lastMonday - 52 * 7 * 864e5;

  const perDay = new Map<string, number>();
  for (const s of sessions) perDay.set(s.date, (perDay.get(s.date) ?? 0) + s.minutes);

  const weeks: HeatCell[][] = [];
  for (let w = 0; w < 53; w++) {
    const col: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const ms = start + (w * 7 + i) * 864e5;
      const date = iso(ms);
      const minutes = perDay.get(date) ?? 0;
      col.push({ date, minutes, level: levelFor(minutes), future: ms > todayMs });
    }
    weeks.push(col);
  }
  return weeks;
}
