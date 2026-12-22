/**
 * How the Moves page judges a trade. Pure.
 *
 * A side that received fewer players than it gave has an empty roster spot, so
 * it also gets an imaginary waiver player per missing player. That player is an
 * estimate: a fixed scoring average, and as many games as a spot that is
 * streamed (dropped and re-filled) can get. Total points decide.
 */
import type { TradeEvent, TradeTeam, TradedPlayer } from './types';

export const WAIVER_PPG = 25;
export const WAIVER_GAMES_PER_WEEK = 4;
/** A gap smaller than this share of the higher total is "about even". */
export const EVEN_SHARE = 0.01;

export const waiverGames = (days: number) => Math.round((Math.max(0, days) * WAIVER_GAMES_PER_WEEK) / 7);

export interface TradeSideView {
  team: TradeTeam;
  players: TradedPlayer[];
  dropped: string[];
  /** `games` and `pts` are for all `count` waiver players together. */
  waiver: { count: number; games: number; pts: number } | null;
  pts: number;
  gp: number;
  ppg: number | null;
}

export interface TradeView {
  sides: [TradeSideView, TradeSideView];
  hasGames: boolean;
  /** Index of the side ahead on total points; null when about even. */
  leader: 0 | 1 | null;
  margin: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function tradeView(trade: TradeEvent, asOfPeriod?: number): TradeView {
  const days = asOfPeriod != null && trade.tradePeriod != null ? asOfPeriod - trade.tradePeriod : 0;
  const side = (
    team: TradeTeam, players: TradedPlayer[], other: TradedPlayer[], dropped: string[] = [],
  ): TradeSideView => {
    const count = Math.max(0, other.length - players.length);
    const games = count * waiverGames(days);
    const waiver = count > 0 ? { count, games, pts: games * WAIVER_PPG } : null;
    const pts = round1(players.reduce((s, p) => s + (p.tracker?.after.pts ?? 0), 0) + (waiver?.pts ?? 0));
    const gp = players.reduce((s, p) => s + (p.tracker?.after.gp ?? 0), 0) + games;
    return { team, players, dropped, waiver, pts, gp, ppg: gp ? round1(pts / gp) : null };
  };
  const sides: [TradeSideView, TradeSideView] = [
    side(trade.teamA, trade.teamAReceived, trade.teamBReceived, trade.teamADropped),
    side(trade.teamB, trade.teamBReceived, trade.teamAReceived, trade.teamBDropped),
  ];
  // The imaginary player alone is no result: wait for a real game.
  const hasGames = [...trade.teamAReceived, ...trade.teamBReceived].some(p => (p.tracker?.after.gp ?? 0) > 0);
  const [a, b] = sides;
  const margin = round1(Math.abs(a.pts - b.pts));
  const even = margin < Math.max(a.pts, b.pts) * EVEN_SHARE || margin === 0;
  return { sides, hasGames, leader: !hasGames || even ? null : a.pts > b.pts ? 0 : 1, margin };
}
