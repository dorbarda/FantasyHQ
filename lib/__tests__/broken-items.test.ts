import { describe, expect, it } from 'vitest';
import { parseStreak } from '../standings';
import { longPeriods, oneWeekOnly } from '../matchup-length';
import { parseScoreboard, toNbaGame } from '../nba-scoreboard';

describe('parseStreak', () => {
  it('reads ESPN streakType / streakLength', () => {
    expect(parseStreak({ streakType: 'WIN', streakLength: 3 })).toEqual({ type: 'W', count: 3 });
    expect(parseStreak({ streakType: 'LOSS', streakLength: 4 })).toEqual({ type: 'L', count: 4 });
  });
  it('is empty before any game', () => {
    expect(parseStreak({}).count).toBe(0);
  });
});

describe('longPeriods', () => {
  const side = (days: number, from = 1) => ({
    pointsByScoringPeriod: Object.fromEntries(Array.from({ length: days }, (_, i) => [from + i, 1])),
  });
  it('flags matchups that span two weeks', () => {
    const schedule = [
      { matchupPeriodId: 1, home: side(6), away: side(5) },
      { matchupPeriodId: 2, home: side(9), away: side(7) },
      { matchupPeriodId: 19, home: side(14, 100), away: side(13, 100) },
    ];
    expect([...longPeriods(schedule)]).toEqual([19]);
  });
  it('drops long matchups from weekly stats', () => {
    expect(oneWeekOnly([{ isLong: true }, { isLong: false }, {}])).toHaveLength(2);
  });
});

describe('toNbaGame', () => {
  const event = (state: string) => ({
    events: [{
      id: '1', date: '2026-12-22T00:00:00Z', status: { type: { state, shortDetail: 'x' } },
      competitions: [{ competitors: [
        { homeAway: 'home', score: '105', team: { id: 17, abbreviation: 'BKN' }, records: [{ summary: '10-18' }] },
        { homeAway: 'away', score: '102', team: { id: 27, abbreviation: 'WSH' }, records: [{ summary: '10-19' }] },
      ] }],
    }],
  });
  it('maps teams, records and state', () => {
    const g = toNbaGame(parseScoreboard(event('post'))[0]);
    expect(g.status).toBe('final');
    expect(g.homeTeam).toMatchObject({ tricode: 'BKN', score: 105, wins: 10, losses: 18 });
  });
  it('shows the Israel tip-off time before a game', () => {
    const g = toNbaGame(parseScoreboard(event('pre'))[0]);
    expect(g.status).toBe('pre');
    expect(g.statusText).toBe('Tue 02:00 Israel time');
  });
});
