import { describe, expect, it } from 'vitest';
import { computeHallOfFame } from '../espn-records';

const game = (week: number, isLong: boolean, winner: 'home' | 'away', home: number, away: number) => ({
  year: 2027, seasonLabel: '2026-27', week, isPlayoff: false, isLong, winner,
  home: { teamName: 'A', ownerName: 'A', score: home },
  away: { teamName: 'B', ownerName: 'B', score: away },
  margin: Math.abs(home - away),
});

describe('computeHallOfFame', () => {
  it('counts two-week matchups in win % but not in the weekly average', () => {
    const teams = [{ ownerName: 'A', teamName: 'A', wins: 2, losses: 1, pf: 3800 }];
    const [a] = computeHallOfFame(
      [game(1, false, 'home', 1000, 900), game(2, true, 'home', 2000, 1800), game(3, false, 'away', 800, 900)],
      [{ year: 2027, seasonLabel: '2026-27', championOwner: null, teams }],
    );
    expect(a.winPct).toBe(66.7);
    expect(a.avgWeeklyScore).toBe(900);
  });
});
