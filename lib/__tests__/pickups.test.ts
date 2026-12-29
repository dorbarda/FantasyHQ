import { describe, it, expect } from 'vitest';
import { weekPickups, negativeGames, addsFromTransactions, type RosterDay } from '../pickups';

const entry = (id: number, slot: number, sp: number, pts?: number, min = 20) => ({
  lineupSlotId: slot,
  playerPoolEntry: { player: { id, fullName: `P${id}`, proTeamId: 2,
    stats: pts === undefined ? [] : [{ statSourceId: 0, scoringPeriodId: sp, appliedTotal: pts, stats: { '40': min } }] } },
});
const day = (scoringPeriodId: number, teams: Record<number, unknown[]>): RosterDay => ({ scoringPeriodId, teams });
const teams = { 1: { name: 'One', owner: 'A' }, 2: { name: 'Two', owner: 'B' } };
const scores = { 1: 100, 2: 200 };
const add = (teamId: number, playerId: number, scoringPeriodId: number) => ({ teamId, playerId, scoringPeriodId });

describe('weekPickups', () => {
  const run = (before: RosterDay | null, days: RosterDay[], adds: ReturnType<typeof add>[]) =>
    weekPickups({ before, days, adds, teams, scores, proTeams: { 2: 'BOS' } });

  it('counts starter points from the first roster day, bench left out', () => {
    const r = run(day(1, { 1: [entry(9, 0, 1, 50)], 2: [] }), [
      day(2, { 1: [entry(9, 0, 2, 50), entry(5, 0, 2, 30)], 2: [] }),
      day(3, { 1: [entry(5, 12, 3, 40)], 2: [] }),
      day(4, { 1: [entry(5, 11, 4, 11)], 2: [] }),
    ], [add(1, 5, 1)]); // added after day 1's games, on the roster from day 2
    expect(r.teams[0]).toMatchObject({ ownerName: 'A', pickups: 1, games: 2, points: 41, avgPoints: 20.5, share: 41 });
    expect(r.teams[1]).toMatchObject({ ownerName: 'B', pickups: 0, games: 0, points: 0, avgPoints: null });
    expect(r.best).toMatchObject([{ playerName: 'P5', proTeam: 'BOS', ownerName: 'A', points: 41, games: 2 }]);
  });

  it('ignores trades, earlier pickups, and adds that only land next week', () => {
    const r = run(day(1, { 1: [entry(7, 0, 1, 5)], 2: [] }), [
      day(2, { 1: [entry(7, 0, 2, 5), entry(8, 0, 2, 60)], 2: [] }),
    ], [add(1, 7, 1), add(1, 6, 2)]);
    expect(r.teams.every(t => t.pickups === 0 && t.points === 0)).toBe(true);
    expect(r.best).toEqual([]);
  });

  it('stops at the drop, and counts a re-add as another pickup', () => {
    const r = run(day(1, { 1: [], 2: [] }), [
      day(2, { 1: [entry(5, 0, 2, 10)], 2: [] }),
      day(3, { 1: [], 2: [entry(5, 0, 3, 20)] }),
      day(4, { 1: [entry(5, 0, 4, 1)], 2: [] }),
    ], [add(1, 5, 2), add(2, 5, 3), add(1, 5, 4)]);
    expect(r.teams.find(t => t.ownerName === 'A')).toMatchObject({ pickups: 2, points: 11 });
    expect(r.teams.find(t => t.ownerName === 'B')).toMatchObject({ pickups: 1, points: 20 });
  });

  it('does not count a trade return of a player first picked up that week', () => {
    const r = run(day(1, { 1: [], 2: [] }), [
      day(2, { 1: [entry(5, 0, 2, 10)], 2: [] }),
      day(3, { 1: [], 2: [] }),
      day(4, { 1: [], 2: [] }),
      day(5, { 1: [entry(5, 0, 5, 30)], 2: [] }),
    ], [add(1, 5, 2)]);
    expect(r.teams[0]).toMatchObject({ pickups: 1, points: 10 });
  });

  it('keeps ties for best pickup, and treats week 1 day 1 as the baseline', () => {
    const r = run(null, [
      day(1, { 1: [entry(9, 0, 1, 99)], 2: [] }),
      day(2, { 1: [entry(5, 0, 2, 10)], 2: [entry(6, 0, 2, 10)] }),
    ], [add(1, 9, 1), add(1, 5, 2), add(2, 6, 2)]);
    expect(r.best.map(b => b.playerName).sort()).toEqual(['P5', 'P6']);
  });
});

describe('negativeGames', () => {
  it('lists starters below zero, worst first; bench, IR and zero left out', () => {
    const r = negativeGames([
      day(2, { 1: [entry(1, 0, 2, -3), entry(2, 12, 2, -9), entry(3, 13, 2, -8), entry(4, 1, 2, 0)], 2: [] }),
      day(3, { 1: [], 2: [entry(5, 11, 3, -6)] }),
    ], teams, { 2: 'BOS' });
    expect(r.map(g => [g.playerName, g.ownerName, g.fantasyPoints, g.scoringPeriodId]))
      .toEqual([['P5', 'B', -6, 3], ['P1', 'A', -3, 2]]);
  });
});

describe('addsFromTransactions', () => {
  it('keeps executed adds only, once per transaction', () => {
    const tx = (id: string, type: string, status: string | undefined, itemType = 'ADD') =>
      ({ id, type, status, scoringPeriodId: 4, items: [{ type: itemType, playerId: 5, toTeamId: 1 }] });
    expect(addsFromTransactions([
      tx('a', 'FREEAGENT', 'EXECUTED'), tx('a', 'FREEAGENT', 'EXECUTED'),
      tx('b', 'WAIVER', 'FAILED_INVALIDPLAYERSOURCE'), tx('c', 'WAIVER', 'PENDING'),
      tx('d', 'TRADE_ACCEPT', 'EXECUTED', 'TRADE'), { id: 'e', type: 'TRADE_ACCEPT' },
    ])).toEqual([{ teamId: 1, playerId: 5, scoringPeriodId: 4 }]);
  });
});
