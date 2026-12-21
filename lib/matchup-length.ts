/**
 * Some matchups last two weeks (playoff rounds, the All-Star break), so their
 * scores are about double and must not count as one-week records.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

/** A normal week has at most 7–9 game days; a double one has about 14. */
const MAX_ONE_WEEK_DAYS = 10;

/** Matchup periods of one season that spanned more than a week. */
export function longPeriods(schedule: any[]): Set<number> {
  const days = new Map<number, Set<string>>();
  for (const m of schedule) {
    const set = days.get(m.matchupPeriodId) ?? new Set<string>();
    for (const side of [m.home, m.away]) {
      Object.keys(side?.pointsByScoringPeriod ?? {}).forEach(d => set.add(d));
    }
    days.set(m.matchupPeriodId, set);
  }
  return new Set([...days].filter(([, d]) => d.size > MAX_ONE_WEEK_DAYS).map(([p]) => p));
}

export function oneWeekOnly<T extends { isLong?: boolean }>(matchups: T[]): T[] {
  return matchups.filter(m => !m.isLong);
}
