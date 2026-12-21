import { describe, expect, it } from 'vitest';
import { computeAnalysis, pointsPerPlayer, shortWeekNote } from '../analysis';
import type { MatchupDepthRow } from '../types';

function row(teamId: string, week: number, teamScore: number, totalPlayers: number, opponentScore: number, days = [5, 5]): MatchupDepthRow {
  return {
    teamId, teamName: `${teamId} team`, ownerName: teamId, matchupPeriod: week,
    teamScore, opponentScore, opponentName: 'x', totalPlayers, dailyPlayers: days,
    scorePP: teamScore / totalPlayers, won: teamScore > opponentScore,
  } as MatchupDepthRow;
}

const rows = [
  row('A', 1, 1000, 10, 600), row('B', 1, 600, 10, 1000),
  row('A', 2, 300, 30, 900), row('B', 2, 900, 30, 300),
];

describe('computeAnalysis', () => {
  const a = computeAnalysis(rows)!;
  const team = (id: string) => a.teams.find(t => t.teamId === id)!;

  it('points per player is all points over all players, not a mean of weekly values', () => {
    expect(team('A').perPlayer).toBeCloseTo(1300 / 40); // weekly mean would be 55
  });

  it('luck is wins minus deserved wins, with the value a week ago', () => {
    expect(team('A')).toMatchObject({ wins: 1, expectedWins: 1, luck: 0, lastWeekLuck: 0 });
  });

  it('leaves weeks with no roster data out of points per player', () => {
    expect(pointsPerPlayer([row('A', 1, 1000, 10, 0), { ...row('A', 2, 900, 1, 0), totalPlayers: 0 }])).toBe(100);
  });

  it('sorts teams by average weekly score and keeps every week for the form line', () => {
    expect(a.teams.map(t => t.teamId)).toEqual(['B', 'A']);
    expect(team('A').form).toEqual([100, 10]);
  });

  it('returns null before any week is finished', () => {
    expect(computeAnalysis(rows.map(r => ({ ...r, won: null })))).toBeNull();
  });
});

describe('shortWeekNote', () => {
  it('says so when a week with empty days is most teams’ worst week', () => {
    const short = [...rows, row('A', 3, 100, 5, 200, [5, 0]), row('B', 3, 200, 5, 100, [5, 0])];
    expect(shortWeekNote(short, computeAnalysis(short)!.teams)).toContain('Week 3 was short: on 1 day');
  });
  it('is empty otherwise', () => {
    expect(shortWeekNote(rows, computeAnalysis(rows)!.teams)).toBeNull();
  });
});
