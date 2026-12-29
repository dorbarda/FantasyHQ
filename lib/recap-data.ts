/**
 * Loading side of the recap: pulls depth rows from the nightly snapshot,
 * falling back to a live ESPN fetch, then to nothing. Kept apart from
 * lib/recap.ts so the computation there stays pure and testable.
 */
import { readSnapshot } from './snapshots';
import { hasEspnCredentials, getMatchupDepth } from './espn';
import type { MatchupDepthData, MatchupDepthRow, NegativeGame, RecordsData, WeekPickups, WeeklyTopPlayer } from './types';
import { topWeeklyScores, topManagerWeeks, type RecapContext, type TopWeeklyScore, type TopManagerWeek } from './recap';
import { CURRENT_SEASON } from './season';
import { loadScheduleSeason } from './schedule-data';
import { buildDateIndex } from './espn-schedule';
import { weekdayLabel } from './week-daily';

async function loadDepth(): Promise<MatchupDepthData | null> {
  const snap = readSnapshot<MatchupDepthData>('matchup-depth');
  if (snap) return snap.data;

  if (hasEspnCredentials()) {
    try {
      return await getMatchupDepth();
    } catch (err) {
      console.error('Recap depth fetch failed:', err);
    }
  }
  return null;
}

export async function loadRecapRows(): Promise<MatchupDepthRow[]> {
  return (await loadDepth())?.rows ?? [];
}

/** Top 10 players of one week ([] on snapshots built before this field existed). */
export async function loadTopPlayersForWeek(week: number): Promise<WeeklyTopPlayer[]> {
  return (await loadDepth())?.topPlayersByWeek?.find(w => w.matchupPeriod === week)?.players ?? [];
}

/** One week's pickup points per manager, or null on snapshots without them. */
export async function loadPickupsForWeek(week: number): Promise<WeekPickups | null> {
  return (await loadDepth())?.pickupsByWeek?.find(w => w.matchupPeriod === week) ?? null;
}

/** One week's below-zero games with the US game day, or null on snapshots without them. */
export async function loadNegativeGamesForWeek(week: number): Promise<(NegativeGame & { day: string })[] | null> {
  const games = (await loadDepth())?.negativeGamesByWeek?.find(w => w.matchupPeriod === week)?.games;
  if (!games) return null;
  const season = games.length > 0 ? await loadScheduleSeason() : null;
  const index = season ? buildDateIndex(season.schedules) : null;
  return games.map(g => {
    const date = index?.dateFor(g.scoringPeriodId);
    return { ...g, day: date ? weekdayLabel(date) : '' };
  });
}

/** The season's 10 best single-week player totals (finished weeks only). */
export async function loadSeasonTopWeeklyScores(): Promise<TopWeeklyScore[]> {
  return topWeeklyScores((await loadDepth())?.topPlayersByWeek);
}

/** The season's 10 best single-week team scores (finished weeks only). */
export async function loadSeasonTopManagerWeeks(): Promise<TopManagerWeek[]> {
  return topManagerWeeks(await loadRecapRows());
}

/**
 * Everything the season highlights need besides this season's rows: earlier
 * seasons' games (records snapshot) and this season's top players and bench
 * games (depth snapshot). Missing pieces just mean fewer highlights.
 */
export async function loadRecapContext(): Promise<RecapContext> {
  const depth = await loadDepth();
  const records = readSnapshot<RecordsData>('records');
  return {
    pastSeasons: (records?.data.matchups ?? []).filter(m => m.year < CURRENT_SEASON),
    topPlayersByWeek: depth?.topPlayersByWeek,
    benchGamesByWeek: depth?.benchGamesByWeek,
  };
}
