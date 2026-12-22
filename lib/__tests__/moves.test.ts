import { describe, expect, it } from 'vitest';
import { tradeView, waiverGames } from '../moves';
import { firstDayAfter } from '../trade-tracker';
import type { TradeEvent, TradedPlayer } from '../types';

const player = (id: number, pts: number, gp: number): TradedPlayer => ({
  playerId: id, playerName: `P${id}`, proTeam: 'BOS', position: 'F',
  tracker: { before: { gp: 1, pts: 1, avg: 1 }, after: { gp, pts, avg: gp ? pts / gp : null }, avgChange: null },
});

const trade = (a: TradedPlayer[], b: TradedPlayer[]): TradeEvent => ({
  tradeId: 't', date: 0, tradePeriod: 35,
  teamA: { teamId: 1, teamName: 'A', ownerName: 'Amir Ben Izhak' },
  teamB: { teamId: 2, teamName: 'B', ownerName: 'Dor Barda' },
  teamAReceived: a, teamBReceived: b,
});

describe('waiverGames', () => {
  it('is 4 games a week, pro rata by day', () => {
    expect(waiverGames(7)).toBe(4);
    expect(waiverGames(29)).toBe(17);
    expect(waiverGames(27)).toBe(15);
    expect(waiverGames(0)).toBe(0);
  });
});

describe('tradeView', () => {
  const t = trade([player(1, 385, 11), player(2, 324, 10)], [player(3, 424, 11)]);

  it('gives the side that received fewer players a 25-a-game waiver player', () => {
    const v = tradeView(t, 64);
    expect(v.sides[0]).toMatchObject({ pts: 709, gp: 21, waiver: null });
    expect(v.sides[1].waiver).toEqual({ count: 1, games: 17, pts: 425 });
    expect(v.sides[1]).toMatchObject({ pts: 849, gp: 28 });
    expect(v.leader).toBe(1);
    expect(v.margin).toBe(140);
  });

  it('adds one waiver player per missing player', () => {
    const v = tradeView(trade([player(1, 0, 0), player(2, 0, 0), player(3, 0, 0)], [player(4, 100, 4)]), 42);
    expect(v.sides[1].waiver).toEqual({ count: 2, games: 8, pts: 200 });
  });

  it('calls a gap under 1% even', () => {
    const v = tradeView(trade([player(1, 1000, 30)], [player(2, 995, 30)]), 64);
    expect(v.leader).toBeNull();
  });

  it('has no leader before anyone has played', () => {
    expect(tradeView(trade([player(1, 0, 0)], [player(2, 0, 0)]), 35).hasGames).toBe(false);
  });
});

describe('firstDayAfter', () => {
  it('counts the trade day when the game starts after the trade', () => {
    expect(firstDayAfter(35, 1000, 2000)).toBe(35);
    expect(firstDayAfter(35, 1000, null)).toBe(35);
  });
  it('leaves a game that had already started with the old team', () => {
    expect(firstDayAfter(35, 3000, 2000)).toBe(36);
  });
});
