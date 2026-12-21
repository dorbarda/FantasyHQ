import { describe, it, expect } from 'vitest';
import { weekToFreeze } from '../week-projections';
import type { ProTeamSchedule } from '../espn-schedule';

/** One game a day at 00:00 UTC (evening of the day before, US time), Dec 7 → Dec 27, 2026. */
const DAY = 86_400_000;
const FIRST_TIP = Date.parse('2026-12-08T00:00:00Z'); // Mon Dec 7 in the US
const schedules: ProTeamSchedule[] = [{
  proTeamId: 1, abbrev: 'AAA',
  games: Array.from({ length: 21 }, (_, i) => ({
    scoringPeriodId: i + 1, opponentId: 9, isHome: true, dateMs: FIRST_TIP + i * DAY,
  })),
}];
const range = (from: number) => Array.from({ length: 7 }, (_, i) => from + i);
const weeks = { 8: range(1), 9: range(8), 10: range(15) }; // Mondays Dec 7, 14, 21
const at = (iso: string) => weekToFreeze(weeks, schedules, Date.parse(iso));

describe('weekToFreeze', () => {
  it('Sunday evening: the week that starts tomorrow', () => {
    expect(at('2026-12-13T17:00:00Z')).toBe(9);
    expect(at('2026-12-20T20:27:00Z')).toBe(10);
  });

  it('a run delayed to Monday still means the week starting that day, not the next one', () => {
    expect(at('2026-12-14T06:56:00Z')).toBe(9);
    expect(at('2026-12-14T08:57:00Z')).toBe(9); // the run that froze week 10 a week early
  });

  it('nothing once the week has tipped off, until the next Sunday', () => {
    expect(at('2026-12-15T00:00:00Z')).toBeNull();
    expect(at('2026-12-17T12:00:00Z')).toBeNull();
    expect(at('2026-12-19T20:00:00Z')).toBeNull();
  });

  it('nothing after the last week', () => {
    expect(at('2026-12-27T20:00:00Z')).toBeNull();
  });
});
