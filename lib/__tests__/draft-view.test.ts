import { describe, expect, it } from 'vitest';
import { finishRank } from '../espn-draft';
import { draftTeams, extremePick, ownerTeamName, playerHistories, toneOf } from '../draft-view';
import { teamLogoSrc } from '../team-logos';
import type { DraftBoardData, DraftPick } from '../types';

const pick = (over: Partial<DraftPick>): DraftPick => ({
  overallPick: 1, round: 1, roundPick: 1, draftSlot: 1, teamId: 1, ownerName: 'Dor Barda',
  playerId: 1, playerName: 'A', position: 'PG', proTeam: 'BOS', fp: 0, gp: 1, projFp: 0, projGp: 0,
  projRank: null, actualRank: null, didNotPlay: false, decision: null, result: null,
  decisionGrade: '?', grade: '?', ...over,
});

const board = (year: number, picks: DraftPick[], over: Partial<DraftBoardData> = {}): DraftBoardData => ({
  year, seasonLabel: `${year - 1}-${String(year).slice(2)}`,
  teams: [
    { teamId: 1, ownerName: 'Dor Barda', teamName: 'Old name', draftSlot: 1 },
    { teamId: 2, ownerName: 'Gelless', teamName: 'Other', draftSlot: 2 },
  ],
  picks, rounds: 13, hasStats: true, hasProjections: false, inProgress: false,
  gamesPlayed: 82, rankBasis: 'total', poolSize: 200, ...over,
});

describe('finishRank', () => {
  const ranks = new Map([[7, 12]]);
  it('counts a drafted player who did not play as 201', () => {
    expect(finishRank({ id: 9, gp: 0 }, ranks, 201)).toBe(201);
  });
  it('gives the rank, or 201 below the pool', () => {
    expect(finishRank({ id: 7, gp: 5 }, ranks, 201)).toBe(12);
    expect(finishRank({ id: 8, gp: 5 }, ranks, 201)).toBe(201);
  });
  it('stays unknown when ESPN returned no data for the player', () => {
    expect(finishRank(undefined, ranks, 201)).toBeNull();
  });
});

describe('draftTeams', () => {
  it('scores each team against the round median, rounds 1-10 only, best first', () => {
    const data = board(2027, [
      pick({ teamId: 1, round: 1, result: 10 }),
      pick({ teamId: 2, round: 1, result: -20, draftSlot: 2 }),
      pick({ teamId: 1, round: 11, result: 500 }),
    ]);
    const teams = draftTeams(data);
    expect(teams.map(t => [t.owner, t.score])).toEqual([['Dor Barda', 15], ['Dor Gelless', -15]]);
    expect(teams[0].best?.result).toBe(10);
    expect(teams[0].picks).toHaveLength(2);
  });
  it('uses the projection before the season starts', () => {
    const data = board(2027, [pick({ teamId: 1, decision: 4 }), pick({ teamId: 2, decision: 0 })], { hasStats: false, hasProjections: true });
    expect(draftTeams(data)[0].score).toBe(2);
  });
});

it('finds the best and worst pick of rounds 1-10', () => {
  const data = board(2027, [pick({ result: 3 }), pick({ result: -90 }), pick({ round: 13, result: 104 })]);
  expect(extremePick(data, 'best')?.result).toBe(3);
  expect(extremePick(data, 'worst')?.result).toBe(-90);
});

it('colours by places gained or lost', () => {
  expect([10, 9, 4, 3, -3, -4, -10, -11, null].map(toneOf))
    .toEqual(['up2', 'up1', 'up1', 'same', 'same', 'down1', 'down1', 'down2', 'none']);
});

it('gives every current owner a portrait, under any ESPN spelling', () => {
  for (const name of ['Gelless', 'Dor Gelless & the monkey comeback', 'Dor Barda', 'Nir Zele', 'Ilay Mendel']) {
    expect(teamLogoSrc(ownerTeamName(name))).not.toBeNull();
  }
  expect(teamLogoSrc(ownerTeamName('fake 23'))).toBeNull();
});

it('keeps one history per player id, even when ESPN renames the player', () => {
  const list = playerHistories([
    board(2027, [pick({ playerId: 5, playerName: 'Jimmy Butler III', overallPick: 30, proTeam: 'GSW', result: 2 })]),
    board(2021, [pick({ playerId: 5, playerName: 'Jimmy Butler', overallPick: 10, proTeam: 'MIA', result: -1 })]),
  ]);
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ name: 'Jimmy Butler III', proTeam: 'GSW', avgPick: 20, beat: 1 });
  expect(list[0].seasons.map(s => s.year)).toEqual([2027, 2021]);
  expect(list[0].names).toContain('Jimmy Butler');
});
