/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  WeeklyTopPlayer, BenchGame,
  StandingEntry, MatchupsData, Matchup, Player,
  RulesData, SeasonStats,
  CategoryStanding, LuckTableEntry, StatsData,
  BracketMatchup, BracketTeam, PlayoffBracketData,
  MatchupDepthRow, MatchupDepthData,
  TransactionPlayer, FantasyTeamActivity, TransactionsData,
  TradeEvent, TradedPlayer,
} from './types';
import { parseStreak } from './standings';
import { computeFP, extractSeasonStats, extractPerGameStats } from './scoring';

import { CURRENT_SEASON } from './season';
import { NON_SCORING_SLOTS, countStartersOnDay, dayStatLine } from './lineup';
import { addsFromTransactions, negativeGames, weekPickups, type RosterDay } from './pickups';
import { loadScheduleSeason } from './schedule-data';
import { weeksOf } from './espn-schedule';
import { projectRestOfWeek } from './week-projections';
import { attachInjuryDetails } from './espn-injuries';
import { firstDayAfter, gameLines, gameLogRequest, periodFromSchedule, periodOfDate, trackPlayer, type GameLine } from './trade-tracker';

const ESPN_S2 = process.env.ESPN_S2;
const SWID = process.env.SWID;
const LEAGUE_ID = process.env.LEAGUE_ID;
const SEASON = CURRENT_SEASON;

export function hasEspnCredentials() {
  return !!(ESPN_S2 && SWID && LEAGUE_ID);
}

const BASE = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/${SEASON}/segments/0/leagues/${LEAGUE_ID}`;

async function espnFetch(params: string, extraHeaders?: Record<string, string>, noCache = false): Promise<any> {
  const url = `${BASE}${params}`;
  const cacheOpt: RequestInit = noCache
    ? { cache: 'no-store' }
    : { next: { revalidate: 1800 } } as RequestInit;
  const res = await fetch(url, {
    headers: {
      Cookie: `espn_s2=${ESPN_S2}; SWID=${SWID}`,
      Accept: 'application/json',
      ...extraHeaders,
    },
    ...cacheOpt,
  });
  if (!res.ok) throw new Error(`ESPN API ${res.status} for ${url}`);
  return res.json();
}

/**
 * Cheapest possible authenticated call, used to tell two very different
 * failures apart: dead cookies vs. a season that simply hasn't started.
 * Throws when ESPN rejects us; resolves when the league answers.
 */
export async function checkEspnAuth(): Promise<void> {
  const data = await espnFetch('?view=mTeam', undefined, true);
  if (!data || !Array.isArray(data.teams)) {
    throw new Error('ESPN answered but returned no teams — league id or season may be wrong');
  }
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const PRO_TEAMS: Record<number, string> = {
  1:'ATL', 2:'BOS', 3:'NOP', 4:'CHI', 5:'CLE', 6:'DAL', 7:'DEN', 8:'DET',
  9:'GSW', 10:'HOU', 11:'IND', 12:'LAC', 13:'LAL', 14:'MIA', 15:'MIL',
  16:'MIN', 17:'BKN', 18:'NYK', 19:'ORL', 20:'PHI', 21:'PHX', 22:'POR',
  23:'SAC', 24:'SAS', 25:'OKC', 26:'UTA', 27:'WAS', 28:'TOR', 29:'MEM',
  30:'CHA',
};

function buildMemberMap(members: any[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const m of members) {
    map[m.id] = `${m.firstName} ${m.lastName}`.trim();
  }
  return map;
}

// Override the display label for specific teams (e.g. two owners share a first name)
const TEAM_DISPLAY_LABEL: Record<string, string> = {
  'Nordau Peaky Blinder':   'Barda',
  "Flint Tropics 70's Show": 'Gelless',
};

function resolveOwnerName(teamName: string, ownerIds: string[], memberMap: Record<string, string>): string {
  if (TEAM_DISPLAY_LABEL[teamName]) return TEAM_DISPLAY_LABEL[teamName];
  return ownerIds.map(id => memberMap[id] || 'Unknown').join(' & ');
}


function rankValues<T>(
  items: T[],
  getValue: (item: T) => number,
  lowerIsBetter = false
): Map<T, number> {
  const sorted = [...items].sort((a, b) =>
    lowerIsBetter
      ? getValue(a) - getValue(b)
      : getValue(b) - getValue(a)
  );
  const rankMap = new Map<T, number>();
  sorted.forEach((item, i) => rankMap.set(item, i + 1));
  return rankMap;
}

// ─── SHARED HELPERS ──────────────────────────────────────────────────────────

/**
 * Startable games each team still has this matchup week — same rules as the
 * frozen projections (IR out, 10 starting spots incl. 3 UTIL, highest averages
 * start). Days come from the NBA schedule, so the week's real length is used
 * (week 1 is 6 days). Today counts only games not started yet; starters who
 * already played still hold their spot. Also returns the points those games
 * should add (player average × games), for the live projection.
 */
async function makeGamesLeft(teams: any[], matchupPeriod: number, currentScoringPeriod: number) {
  const season = await loadScheduleSeason();
  const days = season ? (weeksOf(season)[matchupPeriod] ?? []) : [];
  const remaining = days.filter(sp => sp >= currentScoringPeriod);
  const byId = new Map(teams.map(t => [t.id, t]));
  // Later days use tomorrow's rosters, so overnight pickups count (ESPN
  // shows them only from the day they take effect).
  const nextById = new Map<number, any>();
  if (remaining.some(sp => sp > currentScoringPeriod)) {
    try {
      const next = await espnFetch(`?view=mRoster&view=mTeam&scoringPeriodId=${currentScoringPeriod + 1}`, undefined, true);
      for (const t of next.teams || []) nextById.set(t.id, t);
    } catch {
      /* fall back to today's rosters */
    }
  }
  // Expected return dates, so OUT players count again once back.
  await attachInjuryDetails([{ teams }, { teams: [...nextById.values()] }],
    (params, headers) => espnFetch(params, headers, true));
  const hasPlayed = (player: any, sp: number) =>
    sp === currentScoringPeriod && !!dayStatLine({ playerPoolEntry: { player } }, sp);
  return (teamId: number): { games: number; points: number } => {
    const team = byId.get(teamId);
    if (!team || !season || remaining.length === 0) return { games: 0, points: 0 };
    const p = projectRestOfWeek(team, nextById.get(teamId), currentScoringPeriod, remaining,
      season.schedules, CURRENT_SEASON, matchupPeriod, hasPlayed);
    return { games: p.games, points: p.projectedPoints };
  };
}

// ─── STANDINGS ───────────────────────────────────────────────────────────────

export async function getStandings(): Promise<StandingEntry[]> {
  const data = await espnFetch('?view=mTeam&view=mStandings&view=mNav');
  const teams: any[] = data.teams;
  const members: any[] = data.members || [];
  const memberMap = buildMemberMap(members);

  return teams
    .map((team: any) => {
      const record = team.record?.overall || {};
      const ownerName = resolveOwnerName(team.name || '', team.owners || [], memberMap);
      const moves =
        team.transactionCounter?.acquisitionTotal ??
        team.transactionCounter?.acquisitions ??
        0;

      return {
        rank: team.playoffSeed || 0,
        teamId: `team${team.id}`,
        teamName: team.name || `Team ${team.id}`,
        ownerName,
        wins: record.wins || 0,
        losses: record.losses || 0,
        points: Math.round((record.pointsFor || 0) * 10) / 10,
        streak: parseStreak(record),
        moves,
      };
    })
    .sort((a, b) => a.rank - b.rank);
}

// ─── MATCHUPS ─────────────────────────────────────────────────────────────────

export async function getMatchups(targetWeek?: number): Promise<MatchupsData> {
  const data = await espnFetch(
    '?view=mTeam&view=mMatchup&view=mMatchupScore&view=mScoreboard&view=mRoster',
    undefined, true
  );

  const currentMatchupPeriod: number = data.status?.currentMatchupPeriod || 1;
  const currentScoringPeriod: number =
    data.scoringPeriodId || data.status?.latestScoringPeriod || currentMatchupPeriod;

  const requestedWeek = Math.max(1, targetWeek ?? currentMatchupPeriod);

  const teams: any[] = data.teams || [];
  const members: any[] = data.members || [];
  const memberMap = buildMemberMap(members);

  // Build team map (W-L record, roster)
  const teamMap: Record<number, any> = {};
  for (const t of teams) {
    const ownerName = resolveOwnerName(t.name || '', t.owners || [], memberMap);
    const record = t.record?.overall || {};
    teamMap[t.id] = {
      teamId: `team${t.id}`,
      teamName: t.name || `Team ${t.id}`,
      ownerName,
      wins: record.wins || 0,
      losses: record.losses || 0,
    };
  }

  // H2H records from all completed regular-season matchups.
  // Ghost/automated teams (name contains "fake") are excluded.
  const isGhost = (id: number) => /fake/i.test(teamMap[id]?.teamName ?? '');
  const h2hWins: Record<number, Record<number, number>> = {};
  const allSchedule: any[] = data.schedule || [];
  for (const m of allSchedule) {
    if (m.playoffTierType && m.playoffTierType !== 'NONE') continue;
    if (m.winner !== 'HOME' && m.winner !== 'AWAY') continue;
    const hId: number = m.home?.teamId;
    const aId: number = m.away?.teamId;
    if (!hId || !aId) continue;
    if (isGhost(hId) || isGhost(aId)) continue;
    if (!h2hWins[hId]) h2hWins[hId] = {};
    if (!h2hWins[aId]) h2hWins[aId] = {};
    if (m.winner === 'HOME') h2hWins[hId][aId] = (h2hWins[hId][aId] || 0) + 1;
    else h2hWins[aId][hId] = (h2hWins[aId][hId] || 0) + 1;
  }

  // Total regular-season weeks
  const regularSchedule = allSchedule.filter(
    (m: any) => !m.playoffTierType || m.playoffTierType === 'NONE'
  );
  const totalWeeks = regularSchedule.length > 0
    ? Math.max(...regularSchedule.map((m: any) => m.matchupPeriodId as number))
    : currentMatchupPeriod;

  // Future weeks are allowed — ESPN already has their pairings — so managers
  // can preview who they face and how many games each side gets.
  const week = Math.min(requestedWeek, totalWeeks);
  const isCurrentWeek = week === currentMatchupPeriod;
  const weekMatchups = allSchedule.filter(
    (m: any) =>
      m.matchupPeriodId === week &&
      (!m.playoffTierType || m.playoffTierType === 'NONE')
  );

  const gamesLeft = await makeGamesLeft(teams, currentMatchupPeriod, currentScoringPeriod);

  const blankTeam = { teamId: 'unknown', teamName: 'TBD', ownerName: 'TBD', wins: 0, losses: 0 };

  const matchups: Matchup[] = weekMatchups.map((m: any, idx: number) => {
    const home = m.home || {};
    const away = m.away || {};
    const homeInfo = teamMap[home.teamId] || blankTeam;
    const awayInfo = teamMap[away.teamId] || blankTeam;

    // Current week: totalPointsLive. totalPoints only counts days ESPN has
    // closed (overnight US time), so early Israel mornings it misses last night.
    const points = (side: any) => (isCurrentWeek ? side.totalPointsLive ?? side.totalPoints : side.totalPoints) || 0;
    const homeActual   = Math.round(points(home) * 10) / 10;
    const awayActual   = Math.round(points(away) * 10) / 10;
    const isFinal = m.winner === 'HOME' || m.winner === 'AWAY';
    const isLive  = isCurrentWeek && !isFinal && (homeActual > 0 || awayActual > 0);

    // Current week: our own projection — points so far + player average ×
    // startable games left. Other weeks keep ESPN's (the matchups page swaps
    // in the frozen projection for weeks not started).
    const homeLeft = isCurrentWeek && !isFinal ? gamesLeft(home.teamId) : { games: 0, points: 0 };
    const awayLeft = isCurrentWeek && !isFinal ? gamesLeft(away.teamId) : { games: 0, points: 0 };
    const homeProjected = isCurrentWeek && !isFinal
      ? r1(homeActual + homeLeft.points)
      : r1(home.totalProjectedPointsLive || home.totalPoints || 0);
    const awayProjected = isCurrentWeek && !isFinal
      ? r1(awayActual + awayLeft.points)
      : r1(away.totalProjectedPointsLive || away.totalPoints || 0);

    return {
      id: `m${idx + 1}`,
      home: {
        ...homeInfo,
        projectedScore: homeProjected,
        actualScore: homeActual,
        playersRemainingToday: homeLeft.games,
      },
      away: {
        ...awayInfo,
        projectedScore: awayProjected,
        actualScore: awayActual,
        playersRemainingToday: awayLeft.games,
      },
      isLive,
      isFinal,
      isBattleOfWeek: false, // set below
      h2h: {
        homeWins: h2hWins[home.teamId]?.[away.teamId] || 0,
        awayWins: h2hWins[away.teamId]?.[home.teamId] || 0,
      },
    };
  });

  // Battle of the week: closest matchup by projected score (or actual if final)
  if (matchups.length > 0) {
    let minDiff = Infinity;
    let battleIdx = 0;
    matchups.forEach((m, i) => {
      const a = m.isFinal ? m.home.actualScore : m.home.projectedScore;
      const b = m.isFinal ? m.away.actualScore : m.away.projectedScore;
      const diff = Math.abs(a - b);
      if (diff < minDiff) { minDiff = diff; battleIdx = i; }
    });
    matchups[battleIdx].isBattleOfWeek = true;
  }

  return { week, currentWeek: currentMatchupPeriod, totalWeeks, matchups };
}

// ─── PLAYERS ──────────────────────────────────────────────────────────────────

function r1(n: number) { return Math.round(n * 10) / 10; }

export async function getPlayers(): Promise<Player[]> {
  const posGroupMap: Record<number, 'G' | 'F' | 'C'> = {
    1: 'G', 2: 'G', 3: 'F', 4: 'F', 5: 'C', 6: 'G', 7: 'F', 8: 'F',
  };

  // Fetch roster and last-7-days stats in parallel
  const [rosterData, l7Result] = await Promise.all([
    espnFetch('?view=mRoster&view=mTeam'),
    espnFetch('?view=kona_player_info', {
      'x-fantasy-filter': JSON.stringify({
        players: { limit: 500, filterStatsForTopScoringPeriodIds: { value: 7 } },
      }),
    }).catch(() => null),
  ]);

  // Build L7 per-game map: playerId → per-game stats
  const l7Map = new Map<number, Record<string, number>>();
  for (const entry of ((l7Result?.players || []) as any[])) {
    const player = entry.playerPoolEntry?.player;
    if (!player) continue;
    const pg = extractPerGameStats(player.stats || []);
    if (Object.keys(pg).length > 0) l7Map.set(player.id as number, pg);
  }

  const allPlayers: Player[] = [];
  for (const team of (rosterData.teams || []) as any[]) {
    for (const entry of (team.roster?.entries || []) as any[]) {
      const p = entry.playerPoolEntry?.player;
      if (!p) continue;

      // Season per-game averages
      const s = extractPerGameStats(p.stats || []);
      const pts = r1(s['0']  || 0);
      const reb = r1(s['6']  || 0);
      const ast = r1(s['3']  || 0);
      const stl = r1(s['2']  || 0);
      const blk = r1(s['1']  || 0);
      const tpm = r1(s['17'] || 0);
      const to  = r1(s['11'] || 0);
      const fp  = computeFP(s);

      if (pts === 0 && reb === 0 && ast === 0) continue;

      // Last 7 days per-game averages
      const l7 = l7Map.get(p.id as number) || {};
      const pts7 = r1(l7['0']  || 0);
      const reb7 = r1(l7['6']  || 0);
      const ast7 = r1(l7['3']  || 0);
      const stl7 = r1(l7['2']  || 0);
      const blk7 = r1(l7['1']  || 0);
      const tpm7 = r1(l7['17'] || 0);
      const to7  = r1(l7['11'] || 0);
      const fp7  = computeFP(l7);

      allPlayers.push({
        id: `p${p.id}`,
        name: p.fullName || 'Unknown',
        team: PRO_TEAMS[p.proTeamId] || 'NBA',
        position: posGroupMap[p.defaultPositionId || 5] || 'F',
        pts, reb, ast, stl, blk, tpm, to, fp,
        pts7, reb7, ast7, stl7, blk7, tpm7, to7, fp7,
      });
    }
  }

  return allPlayers
    .sort((a, b) => b.fp - a.fp)
    .slice(0, 30)
    .map((p, i) => ({ ...p, id: `p${i + 1}` }));
}

// ─── STATS PAGE DATA ──────────────────────────────────────────────────────────

export async function getStatsData(): Promise<StatsData> {
  // Fetch roster stats (season totals) + matchup history for categories
  const [rosterData, scheduleData] = await Promise.all([
    espnFetch('?view=mTeam&view=mRoster'),
    espnFetch('?view=mTeam&view=mMatchup&view=mMatchupScore&view=mStandings', undefined, true),
  ]);

  const teams: any[] = rosterData.teams;
  const members: any[] = rosterData.members || [];
  const memberMap = buildMemberMap(members);

  const currentMatchupPeriod: number = scheduleData.status?.currentMatchupPeriod || 1;
  // Count played matchups (all before current period)
  const matchesPlayed = currentMatchupPeriod - 1;

  // ESPN stat IDs
  // 0=PTS, 1=BLK, 2=STL, 3=AST, 6=REB, 11=TO, 13=FGM, 14=FGA, 15=FTM, 16=FTA, 17=3PM, 40=MIN, 41=TD
  const statIds = { pts: '0', blk: '1', stl: '2', ast: '3', reb: '6', to: '11',
    fgm: '13', fga: '14', ftm: '15', fta: '16', tpm: '17', td: '38' }; // 38=TD, not 41 (41=TF)

  // ── Season stats per team ──
  // team.valuesByStat = the stats that counted for the team this season (the
  // "Season Stats" table on ESPN's standings page). Summing the current
  // roster's player totals is only a fallback: it follows traded players,
  // counts bench games, and early in the season picks last season's rows.
  const seasonStats: SeasonStats[] = teams.map((team: any) => {
    const ownerName = resolveOwnerName(team.name || '', team.owners || [], memberMap);

    const totals: Record<string, number> = {};
    Object.values(statIds).forEach(id => { totals[id] = 0; });

    const teamValues: Record<string, number> | undefined = team.valuesByStat;
    if (teamValues && Object.keys(teamValues).length > 0) {
      Object.values(statIds).forEach(id => { totals[id] = teamValues[id] || 0; });
    } else {
      for (const entry of (team.roster?.entries || []) as any[]) {
        const p = entry.playerPoolEntry?.player;
        if (!p) continue;
        const s = extractSeasonStats(p.stats || []);
        Object.entries(statIds).forEach(([, id]) => {
          totals[id] += s[id] || 0;
        });
      }
    }

    const fgm = Math.round(totals[statIds.fgm]);
    const fga = Math.round(totals[statIds.fga]);
    const ftm = Math.round(totals[statIds.ftm]);
    const fta = Math.round(totals[statIds.fta]);

    return {
      teamId: `team${team.id}`,
      teamName: team.name || `Team ${team.id}`,
      ownerName,
      fgm, fga, ftm, fta,
      tpm: Math.round(totals[statIds.tpm]),
      reb: Math.round(totals[statIds.reb]),
      ast: Math.round(totals[statIds.ast]),
      stl: Math.round(totals[statIds.stl]),
      blk: Math.round(totals[statIds.blk]),
      to: Math.round(totals[statIds.to]),
      td: Math.round(totals[statIds.td]),
      pts: Math.round(totals[statIds.pts]),
    };
  });

  // ── Category standings ──
  // Calculate FG% and FT% then rank all categories
  const catData = seasonStats.map(t => ({
    teamId: t.teamId,
    teamName: t.teamName,
    ownerName: t.ownerName,
    fgPctVal: t.fga > 0 ? t.fgm / t.fga : 0,
    ftPctVal: t.fta > 0 ? t.ftm / t.fta : 0,
    tpmVal: t.tpm,
    rebVal: t.reb,
    astVal: t.ast,
    stlVal: t.stl,
    blkVal: t.blk,
    toVal: t.to,
    ptsVal: t.pts,
  }));

  const fgRanks  = rankValues(catData, d => d.fgPctVal);
  const ftRanks  = rankValues(catData, d => d.ftPctVal);
  const tpmRanks = rankValues(catData, d => d.tpmVal);
  const rebRanks = rankValues(catData, d => d.rebVal);
  const astRanks = rankValues(catData, d => d.astVal);
  const stlRanks = rankValues(catData, d => d.stlVal);
  const blkRanks = rankValues(catData, d => d.blkVal);
  const toRanks  = rankValues(catData, d => d.toVal, true); // lower = better
  const ptsRanks = rankValues(catData, d => d.ptsVal);

  const categoryStandings: CategoryStanding[] = catData.map(d => ({
    teamId: d.teamId,
    teamName: d.teamName,
    ownerName: d.ownerName,
    fgPct: { value: d.fgPctVal, rank: fgRanks.get(d)! },
    ftPct: { value: d.ftPctVal, rank: ftRanks.get(d)! },
    tpm:   { value: d.tpmVal,   rank: tpmRanks.get(d)! },
    reb:   { value: d.rebVal,   rank: rebRanks.get(d)! },
    ast:   { value: d.astVal,   rank: astRanks.get(d)! },
    stl:   { value: d.stlVal,   rank: stlRanks.get(d)! },
    blk:   { value: d.blkVal,   rank: blkRanks.get(d)! },
    to:    { value: d.toVal,    rank: toRanks.get(d)! },
    pts:   { value: d.ptsVal,   rank: ptsRanks.get(d)! },
  })).sort((a, b) => {
    // Sort by total category rank score (lower = better)
    const scoreA = a.fgPct.rank + a.ftPct.rank + a.tpm.rank + a.reb.rank +
      a.ast.rank + a.stl.rank + a.blk.rank + a.to.rank + a.pts.rank;
    const scoreB = b.fgPct.rank + b.ftPct.rank + b.tpm.rank + b.reb.rank +
      b.ast.rank + b.stl.rank + b.blk.rank + b.to.rank + b.pts.rank;
    return scoreA - scoreB;
  });

  // ── Luck table ──
  const schedTeams: any[] = scheduleData.teams;
  const luckTable: LuckTableEntry[] = schedTeams.map((team: any) => {
    const ownerName = resolveOwnerName(team.name || '', team.owners || [], memberMap);
    const record = team.record?.overall || {};
    const pf = Math.round((record.pointsFor || 0) * 10) / 10;
    const pa = Math.round((record.pointsAgainst || 0) * 10) / 10;
    const moves = team.transactionCounter?.acquisitionTotal ??
      team.transactionCounter?.acquisitions ?? 0;
    const weeks = matchesPlayed || 1;
    return {
      teamId: `team${team.id}`,
      teamName: team.name || `Team ${team.id}`,
      ownerName,
      pf,
      pa,
      diff: Math.round((pf - pa) * 10) / 10,
      pfPerMatch: Math.round((pf / weeks) * 10) / 10,
      paPerMatch: Math.round((pa / weeks) * 10) / 10,
      movesPerMatch: Math.round((moves / weeks) * 100) / 100,
    };
  }).sort((a, b) => b.pf - a.pf);

  return { matchesPlayed, seasonStats, categoryStandings, luckTable };
}

// ─── PLAYOFF BRACKET ──────────────────────────────────────────────────────────

export async function getPlayoffBracket(): Promise<PlayoffBracketData> {
  const data = await espnFetch(
    '?view=mTeam&view=mMatchup&view=mMatchupScore&view=mStandings&view=mRoster',
    undefined, true
  );

  const currentMatchupPeriod: number = data.status?.currentMatchupPeriod || 1;
  const currentScoringPeriod: number =
    data.scoringPeriodId || data.status?.latestScoringPeriod || currentMatchupPeriod;
  const teams: any[] = data.teams || [];
  const members: any[] = data.members || [];
  const memberMap = buildMemberMap(members);

  // Build team info (seed comes from playoffSeed or rank)
  const teamMap: Record<number, { name: string; owner: string; seed: number }> = {};
  for (const t of teams) {
    const owner = resolveOwnerName(t.name || '', t.owners || [], memberMap);
    teamMap[t.id] = {
      name: t.name || `Team ${t.id}`,
      owner,
      seed: t.playoffSeed || t.rankCalculatedFinal || 0,
    };
  }

  // Filter to playoff matchups only
  const allMatchups: any[] = data.schedule || [];
  const playoffMatchups = allMatchups.filter(
    (m: any) => m.playoffTierType && m.playoffTierType !== 'NONE'
  );

  const isPlayoffs = playoffMatchups.some(
    (m: any) => m.matchupPeriodId === currentMatchupPeriod
  );

  // Determine round numbers: sort unique playoff periods, assign round 1, 2, ...
  const playoffPeriods = Array.from(
    new Set(playoffMatchups.map((m: any) => m.matchupPeriodId as number))
  ).sort((a, b) => a - b);

  const gamesLeft = await makeGamesLeft(teams, currentMatchupPeriod, currentScoringPeriod);

  function makeTeam(side: any, id: number, isCurrentAndLive: boolean): BracketTeam {
    const info = teamMap[id] || { name: '?', owner: '?', seed: 0 };
    return {
      teamId: `team${id}`,
      teamName: info.name,
      ownerName: info.owner,
      score: Math.round((side?.totalPoints || 0) * 10) / 10,
      seed: info.seed,
      playersRemainingToday: isCurrentAndLive
        ? gamesLeft(id).games
        : 0,
    };
  }

  const brackets: BracketMatchup[] = playoffMatchups.map((m: any, idx: number) => {
    const round = playoffPeriods.indexOf(m.matchupPeriodId) + 1;
    const isCurrent = m.matchupPeriodId === currentMatchupPeriod;
    const isFinal = m.winner === 'HOME' || m.winner === 'AWAY';
    const isCurrentAndLive = isCurrent && !isFinal;
    const home = makeTeam(m.home, m.home?.teamId, isCurrentAndLive);
    const away = m.away?.teamId != null ? makeTeam(m.away, m.away.teamId, isCurrentAndLive) : null;

    let winner: 'home' | 'away' | null = null;
    if (m.winner === 'HOME') winner = 'home';
    else if (m.winner === 'AWAY') winner = 'away';

    const isWinners = m.playoffTierType === 'WINNERS_BRACKET';

    return {
      id: `bracket-${idx}`,
      round,
      bracketType: isWinners ? 'winners' : 'consolation',
      matchupPeriodId: m.matchupPeriodId,
      home,
      away,
      winner,
      isCurrentRound: m.matchupPeriodId === currentMatchupPeriod,
    };
  });

  const winners = brackets
    .filter(m => m.bracketType === 'winners')
    .sort((a, b) => a.round - b.round || a.home.seed - b.home.seed);

  const consolation = brackets
    .filter(m => m.bracketType === 'consolation')
    .sort((a, b) => a.round - b.round);

  // Champion = winner of the highest-round winners matchup
  const finalMatchup = winners.filter(m => m.round === playoffPeriods.length)[0] ?? null;
  let champion: BracketTeam | null = null;
  if (finalMatchup?.winner === 'home') champion = finalMatchup.home;
  else if (finalMatchup?.winner === 'away') champion = finalMatchup.away;

  return {
    isPlayoffs,
    currentMatchupPeriod,
    totalRounds: playoffPeriods.length,
    winners,
    consolation,
    champion,
  };
}

// ─── MATCHUP DEPTH ────────────────────────────────────────────────────────────

async function buildDepthData(
  matchupFilter: (m: any) => boolean
): Promise<MatchupDepthData> {
  const scheduleData = await espnFetch('?view=mMatchup&view=mMatchupScore&view=mTeam&view=mSettings', undefined, true);

  const currentMatchupPeriod: number = scheduleData.status?.currentMatchupPeriod || 1;
  // Daily scoring period ID — in daily-scoring leagues this is >> currentMatchupPeriod
  // (e.g. 148 days into the season vs week 18). In weekly-scoring leagues it equals it.
  const currentScoringPeriod: number =
    scheduleData.scoringPeriodId ||
    scheduleData.status?.latestScoringPeriod ||
    currentMatchupPeriod;

  const teams: any[] = scheduleData.teams || [];
  const members: any[] = scheduleData.members || [];
  const memberMap = buildMemberMap(members);

  const teamMeta: Record<number, { name: string; owner: string }> = {};
  for (const t of teams) {
    const owner = resolveOwnerName(t.name || '', t.owners || [], memberMap);
    teamMeta[t.id] = { name: t.name || `Team ${t.id}`, owner };
  }

  const isDailyLeague = currentScoringPeriod > currentMatchupPeriod * 2;

  // Build an exact map of matchupPeriodId → sorted scoring period IDs using the
  // pointsByScoringPeriod field that mMatchupScore already returns for each matchup.
  // This tells us exactly which daily SPs belong to each matchup week with no estimation.
  const schedule: any[] = scheduleData.schedule || [];
  const matchupScoringPeriods: Record<number, number[]> = {};
  for (const m of schedule) {
    const mpId: number = m.matchupPeriodId;
    if (!mpId || matchupScoringPeriods[mpId]) continue;
    const pbsp: Record<string, number> =
      m.home?.pointsByScoringPeriod || m.away?.pointsByScoringPeriod || {};
    const sps = Object.keys(pbsp).map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b);
    if (sps.length > 0) matchupScoringPeriods[mpId] = sps;
  }

  function getScoringPeriods(matchupPeriodId: number): number[] {
    // Use exact SPs derived from score data when available
    const exact = matchupScoringPeriods[matchupPeriodId];
    if (exact && exact.length > 0) return exact;

    if (!isDailyLeague) {
      // Weekly scoring league: one period per matchup, no per-day breakdown available
      return [matchupPeriodId];
    }
    // Fallback: pro-rate scoring periods across matchup weeks
    const spPerWeek = currentScoringPeriod / currentMatchupPeriod;
    const start = Math.round((matchupPeriodId - 1) * spPerWeek) + 1;
    const end = matchupPeriodId < currentMatchupPeriod
      ? Math.round(matchupPeriodId * spPerWeek)
      : currentScoringPeriod;
    const days = Math.min(Math.max(1, end - start + 1), 9);
    return Array.from({ length: days }, (_, i) => start + i);
  }

  const completed = schedule.filter(
    (m: any) => matchupFilter(m) && m.matchupPeriodId < currentMatchupPeriod
  );

  const completedPeriods = Array.from(
    new Set(completed.map((m: any) => m.matchupPeriodId as number))
  ).sort((a, b) => a - b);

  // Fetch roster for EACH scoring period (day) individually so ESPN returns
  // accurate stats for that specific day. All fetches run in parallel — completed
  // weeks are historical and ESPN handles concurrent reads fine.
  // periodDayMap[matchupPeriod][scoringPeriodId][teamId] = entries[]
  const periodDayMap: Record<number, Record<number, Record<number, any[]>>> = {};

  const tasks: Array<{ period: number; sp: number }> = [];
  for (const period of completedPeriods) {
    for (const sp of getScoringPeriods(period)) {
      tasks.push({ period, sp });
    }
  }

  const results = await Promise.allSettled(
    tasks.map(({ sp }) => espnFetch(`?view=mRoster&view=mTeam&scoringPeriodId=${sp}`))
  );
  tasks.forEach(({ period, sp }, j) => {
    if (!periodDayMap[period]) periodDayMap[period] = {};
    periodDayMap[period][sp] = {};
    const r = results[j];
    if (r.status !== 'fulfilled') return;
    for (const team of (r.value.teams || []) as any[]) {
      periodDayMap[period][sp][team.id] = team.roster?.entries || [];
    }
  });

  // Pickups also need the day before each week (who was already on the roster)
  // and the transactions of all those days.
  const periodsWithEve = completedPeriods.map(period => {
    const sps = getScoringPeriods(period);
    return { period, sps, eve: isDailyLeague && sps[0] > 1 ? sps[0] - 1 : null };
  });
  const rosterDays = new Map<number, RosterDay>();
  for (const [j, { sp }] of tasks.entries()) {
    const r = results[j];
    if (r.status !== 'fulfilled') continue;
    rosterDays.set(sp, {
      scoringPeriodId: sp,
      teams: Object.fromEntries(((r.value.teams || []) as any[]).map(t => [t.id, t.roster?.entries || []])),
    });
  }
  const txDays = [...new Set(periodsWithEve.flatMap(w => [...(w.eve ? [w.eve] : []), ...w.sps]))];
  const eves = periodsWithEve.flatMap(w => (w.eve && !rosterDays.has(w.eve) ? [w.eve] : []));
  const [eveResults, txResults] = await Promise.all([
    Promise.allSettled(eves.map(sp => espnFetch(`?view=mRoster&view=mTeam&scoringPeriodId=${sp}`))),
    Promise.allSettled(txDays.map(sp => espnFetch(`?view=mTransactions2&scoringPeriodId=${sp}`))),
  ]);
  eveResults.forEach((r, j) => {
    if (r.status !== 'fulfilled') return;
    rosterDays.set(eves[j], {
      scoringPeriodId: eves[j],
      teams: Object.fromEntries(((r.value.teams || []) as any[]).map(t => [t.id, t.roster?.entries || []])),
    });
  });
  const txBySp = new Map<number, any[]>();
  txResults.forEach((r, j) => {
    if (r.status === 'fulfilled') txBySp.set(txDays[j], r.value.transactions || []);
  });

  // A week with any day missing is left out: no table beats a wrong one.
  const pickupsByWeek = periodsWithEve.flatMap(({ period, sps, eve }) => {
    const needed = eve ? [eve, ...sps] : sps;
    if (!isDailyLeague || needed.some(sp => !rosterDays.has(sp) || !txBySp.has(sp))) return [];
    const scores: Record<number, number> = {};
    for (const m of completed.filter((m: any) => m.matchupPeriodId === period)) {
      for (const side of [m.home, m.away]) if (side?.teamId) scores[side.teamId] = side.totalPoints || 0;
    }
    return [{
      matchupPeriod: period,
      ...weekPickups({
        before: eve ? rosterDays.get(eve)! : null,
        days: sps.map(sp => rosterDays.get(sp)!),
        adds: addsFromTransactions(needed.flatMap(sp => txBySp.get(sp)!)),
        teams: teamMeta, scores, proTeams: PRO_TEAMS,
      }),
    }];
  });
  const negativeGamesByWeek = periodsWithEve
    .filter(({ sps }) => sps.every(sp => rosterDays.has(sp)))
    .map(({ period, sps }) => ({
      matchupPeriod: period,
      games: negativeGames(sps.map(sp => rosterDays.get(sp)!), teamMeta, PRO_TEAMS),
    }));

  const rows: MatchupDepthRow[] = [];

  for (const m of completed) {
    const scoringPeriods = getScoringPeriods(m.matchupPeriodId);

    for (const side of ['home', 'away'] as const) {
      const mySide = m[side];
      const oppSide = m[side === 'home' ? 'away' : 'home'];
      if (!mySide?.teamId) continue;

      const meta = teamMeta[mySide.teamId] || { name: '?', owner: '?' };
      const oppMeta = teamMeta[oppSide?.teamId] || { name: '?', owner: '?' };

      // Starters who played each day (bench/IR excluded), from that day's own roster fetch
      const dailyPlayers = scoringPeriods.map(sp => {
        const entries = periodDayMap[m.matchupPeriodId]?.[sp]?.[mySide.teamId] || [];
        return countStartersOnDay(entries, sp);
      });
      const totalPlayers = dailyPlayers.reduce((s, n) => s + n, 0);

      const teamScore = Math.round((mySide.totalPoints || 0) * 10) / 10;
      const oppScore  = Math.round((oppSide?.totalPoints || 0) * 10) / 10;

      const scorePP    = totalPlayers > 0 ? Math.round((teamScore / totalPlayers) * 10) / 10 : 0;
      const efficiency = totalPlayers > 0 ? Math.round((scorePP / totalPlayers) * 1000) / 1000 : 0;

      let won: boolean | null = null;
      if (m.winner === 'HOME') won = side === 'home';
      else if (m.winner === 'AWAY') won = side === 'away';

      rows.push({
        matchupPeriod: m.matchupPeriodId,
        teamId: `team${mySide.teamId}`,
        teamName: meta.name,
        ownerName: meta.owner,
        dailyPlayers: dailyPlayers.slice(0, scoringPeriods.length),
        totalPlayers,
        teamScore,
        opponentName: oppMeta.owner,
        opponentScore: oppScore,
        won,
        scorePP,
        efficiency,
      });
    }
  }

  rows.sort((a, b) => a.matchupPeriod - b.matchupPeriod || a.teamName.localeCompare(b.teamName));

  // Top players per week, from the same per-day roster fetches. Every game
  // a rostered player played counts, bench and IR included — this ranks the
  // players, not what their owners scored.
  const topPlayersByWeek = completedPeriods.map(period => {
    const byPlayer = new Map<number, WeeklyTopPlayer & { raw: number }>();
    for (const sp of getScoringPeriods(period)) {
      for (const [teamId, entries] of Object.entries(periodDayMap[period]?.[sp] || {})) {
        const owner = teamMeta[Number(teamId)]?.owner || '?';
        for (const entry of entries) {
          const p = entry?.playerPoolEntry?.player;
          if (!p?.id) continue;
          const day = dayStatLine(entry, sp);
          if (!day || !(day.appliedTotal > 0 || (day.stats?.['0'] || 0) > 0 || (day.stats?.['40'] || 0) > 0)) continue;
          const cur = byPlayer.get(p.id) || {
            playerId: p.id, playerName: p.fullName || '?', proTeam: PRO_TEAMS[p.proTeamId] || 'FA',
            ownerNames: [] as string[], totalPoints: 0, games: 0, avgPoints: 0, raw: 0,
          };
          cur.raw += day.appliedTotal || 0;
          cur.games += 1;
          if (!cur.ownerNames.includes(owner)) cur.ownerNames.push(owner);
          byPlayer.set(p.id, cur);
        }
      }
    }
    const players = [...byPlayer.values()]
      .sort((a, b) => b.raw - a.raw)
      .slice(0, 10)
      .map(({ raw, ...rest }) => ({
        ...rest,
        totalPoints: Math.round(raw * 10) / 10,
        avgPoints: rest.games > 0 ? Math.round((raw / rest.games) * 10) / 10 : 0,
      }));
    return { matchupPeriod: period, players };
  });

  // Biggest single games left on a bench (slot 12 only — IR can't be started).
  const BENCH_SLOT = 12;
  const benchGamesByWeek = completedPeriods.map(period => {
    const games: BenchGame[] = [];
    for (const sp of getScoringPeriods(period)) {
      for (const [teamId, entries] of Object.entries(periodDayMap[period]?.[sp] || {})) {
        const meta = teamMeta[Number(teamId)];
        for (const entry of entries) {
          const p = entry?.playerPoolEntry?.player;
          if (!p?.fullName || entry.lineupSlotId !== BENCH_SLOT) continue;
          const pts = dayStatLine(entry, sp)?.appliedTotal || 0;
          if (pts <= 0) continue;
          games.push({
            playerName: p.fullName, proTeam: PRO_TEAMS[p.proTeamId] || 'FA',
            ownerName: meta?.owner || '?', teamName: meta?.name || '?',
            fantasyPoints: Math.round(pts * 10) / 10, scoringPeriodId: sp,
          });
        }
      }
    }
    games.sort((a, b) => b.fantasyPoints - a.fantasyPoints);
    return { matchupPeriod: period, games: games.slice(0, 3) };
  });

  // Use the max day count across all completed weeks so every week's columns align
  const daysPerMatchup = completedPeriods.length > 0
    ? Math.max(...completedPeriods.map(p => getScoringPeriods(p).length))
    : 7;

  return { rows, daysPerMatchup, currentMatchupPeriod, completedPeriods, topPlayersByWeek, benchGamesByWeek, pickupsByWeek, negativeGamesByWeek };
}

export async function getMatchupDepth(): Promise<MatchupDepthData> {
  return buildDepthData((m: any) => m.playoffTierType === 'NONE');
}

export async function getPlayoffDepth(): Promise<MatchupDepthData> {
  return buildDepthData((m: any) => m.playoffTierType && m.playoffTierType !== 'NONE');
}

// ─── TOP PERFORMERS (for recap highlights) ───────────────────────────────────

/** ESPN basketball lineup slots that don't score: bench (12) and IR (13). */
export interface DayPerformer {
  date: string;
  playerName: string;
  proTeamId: number;
  fantasyPoints: number;
  ownerName: string;
}

/**
 * The best fantasy games on the league's rosters, per day — only players in a
 * scoring lineup slot, so the points actually counted for their owner.
 * One roster fetch per day, the same call the depth pages make.
 */
export async function getTopPerformers(
  days: Array<{ date: string; scoringPeriodId: number }>,
  perDay = 5
): Promise<DayPerformer[]> {
  const out: DayPerformer[] = [];

  for (const { date, scoringPeriodId } of days) {
    const data = await espnFetch(`?view=mRoster&view=mTeam&scoringPeriodId=${scoringPeriodId}`, undefined, true);
    const memberMap = buildMemberMap(data.members || []);
    const dayList: DayPerformer[] = [];

    for (const team of (data.teams || []) as any[]) {
      const ownerName = resolveOwnerName(team.name || '', team.owners || [], memberMap);
      for (const entry of (team.roster?.entries || []) as any[]) {
        if (NON_SCORING_SLOTS.has(entry.lineupSlotId)) continue;
        const p = entry.playerPoolEntry?.player;
        if (!p?.fullName) continue;
        const dayStat = (p.stats || []).find(
          (st: any) => st.statSourceId === 0 && st.scoringPeriodId === scoringPeriodId
        );
        const fantasyPoints = Math.round((dayStat?.appliedTotal || 0) * 10) / 10;
        if (fantasyPoints <= 0) continue;
        dayList.push({ date, playerName: p.fullName, proTeamId: p.proTeamId, fantasyPoints, ownerName });
      }
    }

    dayList.sort((a, b) => b.fantasyPoints - a.fantasyPoints);
    out.push(...dayList.slice(0, perDay));
  }
  return out;
}

export interface NightLineupTeam {
  teamId: number;
  teamName: string;
  ownerName: string;
  starters: Array<{ playerId: number; playerName: string; proTeamId: number; fantasyPoints: number; played: boolean }>;
}

/**
 * Every team's starters for one day, with that day's fantasy points — the raw
 * input for the home page's daily recap (lib/nightly.ts). Bench and IR are
 * left out: they don't score for their owner.
 */
export async function getNightLineups(scoringPeriodId: number): Promise<NightLineupTeam[]> {
  const data = await espnFetch(`?view=mRoster&view=mTeam&scoringPeriodId=${scoringPeriodId}`, undefined, true);
  const memberMap = buildMemberMap(data.members || []);

  return ((data.teams || []) as any[]).map(team => ({
    teamId: team.id,
    teamName: team.name || '',
    ownerName: resolveOwnerName(team.name || '', team.owners || [], memberMap),
    starters: ((team.roster?.entries || []) as any[])
      .filter(entry => !NON_SCORING_SLOTS.has(entry.lineupSlotId) && entry.playerPoolEntry?.player?.fullName)
      .map(entry => {
        const p = entry.playerPoolEntry.player;
        const dayStat = (p.stats || []).find(
          (st: any) => st.statSourceId === 0 && st.scoringPeriodId === scoringPeriodId
        );
        const fantasyPoints = dayStat?.appliedTotal || 0;
        const minutes = dayStat?.stats?.['40'] || 0;
        return { playerId: p.id, playerName: p.fullName, proTeamId: p.proTeamId, fantasyPoints, played: minutes > 0 || fantasyPoints !== 0 };
      }),
  }));
}

// ─── TRANSACTIONS ─────────────────────────────────────────────────────────────

export async function getTransactions(): Promise<TransactionsData> {
  // ?view=mTransactions2 returns only the given scoring period's transactions.
  // In daily-scoring leagues scoringPeriodId is a DAY number (can reach ~150+),
  // not the matchup-week number — so we must iterate up to the actual daily
  // scoring period, not just currentMatchupPeriod. Batch 20 at a time.
  const [statusData, rosterData] = await Promise.all([
    espnFetch('?view=mTeam'),
    espnFetch('?view=mRoster&view=mTeam'),
  ]);

  const currentMatchupPeriod: number = statusData.status?.currentMatchupPeriod || 1;
  // In daily leagues this is ~148; in weekly leagues it equals currentMatchupPeriod
  const currentScoringPeriod: number =
    statusData.scoringPeriodId ||
    statusData.status?.latestScoringPeriod ||
    currentMatchupPeriod;

  console.log(`[ESPN] scoringPeriodId=${currentScoringPeriod} matchupPeriod=${currentMatchupPeriod}`);

  const allTransactions: any[] = [];

  // Also fetch without a scoringPeriodId — ESPN sometimes returns trades here
  // (especially when they're associated with period 0 or no period)
  try {
    const baseTx = await espnFetch('?view=mTransactions2');
    allTransactions.push(...(baseTx.transactions || []));
  } catch { /* ignore */ }

  const BATCH = 20;
  for (let i = 1; i <= currentScoringPeriod; i += BATCH) {
    const periods = Array.from(
      { length: Math.min(BATCH, currentScoringPeriod - i + 1) },
      (_, j) => i + j
    );
    const results = await Promise.allSettled(
      periods.map(p => espnFetch(`?view=mTransactions2&scoringPeriodId=${p}`))
    );
    for (const r of results) {
      if (r.status === 'fulfilled') {
        allTransactions.push(...(r.value.transactions || []));
      }
    }
  }

  const teams: any[] = rosterData.teams || [];
  const members: any[] = rosterData.members || [];
  const memberMap = buildMemberMap(members);

  const teamMeta: Record<number, { name: string; owner: string }> = {};
  for (const t of teams) {
    const owner = resolveOwnerName(t.name || '', t.owners || [], memberMap);
    teamMeta[t.id] = { name: t.name || `Team ${t.id}`, owner };
  }

  // Build player info from current rosters first
  const playerInfo: Record<number, { name: string; proTeam: string; position: string }> = {};
  for (const team of teams) {
    for (const entry of (team.roster?.entries || []) as any[]) {
      const p = entry.playerPoolEntry?.player;
      if (!p) continue;
      playerInfo[p.id] = {
        name: p.fullName || `Player ${p.id}`,
        proTeam: PRO_TEAMS[p.proTeamId] || 'FA',
        position: ['PG', 'SG', 'SF', 'PF', 'C', 'G', 'F', 'F'][p.defaultPositionId - 1] || 'F',
      };
    }
  }

  // Walk all transactions, tally ADD actions only (executed, non-pending)
  // Deduplicate by transaction id in case periods overlap
  const seenTxIds = new Set<string>();
  const transactions: any[] = allTransactions.filter(tx => {
    if (seenTxIds.has(tx.id)) return false;
    seenTxIds.add(tx.id);
    return true;
  });
  const playerAddCount: Record<number, number> = {};
  // fantasyTeamPlayerAdds[teamId][playerId] = add count
  const fantasyTeamPlayerAdds: Record<number, Record<number, number>> = {};
  const unknownIds = new Set<number>();

  const rawTrades: any[] = [];

  for (const tx of transactions) {
    // Skip anything that didn't go through: CANCELED waiver claims (still carry
    // an ADD item), FAILED_<REASON> claims, and vetoed/rejected moves.
    const txStatus = (tx.status as string || '').toUpperCase();
    if (
      txStatus === 'PENDING' || txStatus === 'DRAFT' || txStatus === 'PROPOSED' ||
      txStatus.startsWith('FAILED') || txStatus.includes('CANCEL') ||
      txStatus.includes('VETO') || txStatus.includes('REJECT')
    ) continue;
    const isTrade = (tx.type as string || '').toUpperCase().includes('TRADE');
    if (isTrade) {
      rawTrades.push(tx);
      // Collect traded player IDs for name resolution
      for (const item of (tx.items || []) as any[]) {
        if (item.playerId > 0 && !playerInfo[item.playerId]) unknownIds.add(item.playerId);
      }
      continue;
    }
    for (const item of (tx.items || []) as any[]) {
      if (item.type !== 'ADD') continue;
      const playerId: number = item.playerId;
      const toTeamId: number = item.toTeamId;
      if (!playerId || toTeamId < 0) continue;

      playerAddCount[playerId] = (playerAddCount[playerId] || 0) + 1;
      if (!fantasyTeamPlayerAdds[toTeamId]) fantasyTeamPlayerAdds[toTeamId] = {};
      fantasyTeamPlayerAdds[toTeamId][playerId] = (fantasyTeamPlayerAdds[toTeamId][playerId] || 0) + 1;

      if (!playerInfo[playerId]) unknownIds.add(playerId);
    }
  }

  // Players no longer on a roster: one league request per 100 ids, so their
  // team codes match the rostered ones ("SAS", never "SA").
  const idList = Array.from(unknownIds);
  for (let i = 0; i < idList.length; i += 100) {
    try {
      const { params, headers } = gameLogRequest(idList.slice(i, i + 100), SEASON);
      const cards = await espnFetch(params, headers);
      for (const x of (cards?.players || []) as any[]) {
        const p = x?.player;
        if (!p?.id) continue;
        playerInfo[p.id] = {
          name: p.fullName || `Player ${p.id}`,
          proTeam: PRO_TEAMS[p.proTeamId] || 'FA',
          position: ['PG', 'SG', 'SF', 'PF', 'C', 'G', 'F', 'F'][p.defaultPositionId - 1] || 'F',
        };
      }
    } catch (err) {
      console.error('Player lookup failed:', err);
    }
  }

  const rosteredBy: Record<number, string> = {};
  for (const team of teams) {
    for (const entry of (team.roster?.entries || []) as any[]) {
      if (teamMeta[team.id]) rosteredBy[entry.playerId] = teamMeta[team.id].owner;
    }
  }

  // Most-added players: the top 10, plus everyone tied with the 10th.
  const ranked = Object.entries(playerAddCount).sort(([, a], [, b]) => b - a);
  const cutoff = ranked[Math.min(9, ranked.length - 1)]?.[1] ?? 0;
  const topAddedPlayers: TransactionPlayer[] = ranked
    .filter(([, count]) => count >= cutoff)
    .map(([idStr, count]) => {
      const id = Number(idStr);
      const info = playerInfo[id] || { name: `Player ${id}`, proTeam: 'FA', position: 'F' };
      const pickedBy = Object.entries(fantasyTeamPlayerAdds)
        .flatMap(([teamId, counts]) => (counts[id] ? [{ ownerName: teamMeta[Number(teamId)]?.owner ?? 'Unknown', count: counts[id] }] : []))
        .sort((a, b) => b.count - a.count);
      return { playerId: id, playerName: info.name, proTeam: info.proTeam, position: info.position, addCount: count, pickedBy, nowWith: rosteredBy[id] ?? null };
    })
    .sort((a, b) => b.addCount - a.addCount || a.playerName.localeCompare(b.playerName));

  // Adds grouped by NBA team
  const nbaTeamCount: Record<string, number> = {};
  for (const [idStr, count] of Object.entries(playerAddCount)) {
    const proTeam = playerInfo[Number(idStr)]?.proTeam || 'FA';
    if (proTeam === 'FA') continue;
    nbaTeamCount[proTeam] = (nbaTeamCount[proTeam] || 0) + count;
  }
  const addsByNbaTeam = Object.entries(nbaTeamCount)
    .sort(([, a], [, b]) => b - a)
    .map(([team, count]) => ({ team, count }));

  // Per fantasy team: top targeted player + total adds
  const byFantasyTeam: FantasyTeamActivity[] = Object.entries(fantasyTeamPlayerAdds)
    .map(([teamIdStr, playerCounts]) => {
      const teamId = Number(teamIdStr);
      const meta = teamMeta[teamId] || { name: `Team ${teamId}`, owner: 'Unknown' };
      const totalAdds = Object.values(playerCounts).reduce((s, n) => s + n, 0);
      const [topIdStr, topCount] = Object.entries(playerCounts)
        .sort(([, a], [, b]) => b - a)[0] ?? ['0', 0];
      const topId = Number(topIdStr);
      const topInfo = playerInfo[topId] || { name: `Player ${topId}`, proTeam: 'FA', position: 'F' };
      return {
        teamId: `team${teamId}`,
        teamName: meta.name,
        ownerName: meta.owner,
        topPlayer: topInfo.name,
        topPlayerProTeam: topInfo.proTeam,
        topPlayerCount: Number(topCount),
        topPlayerId: topId,
        topPlayerTies: Object.entries(playerCounts)
          .filter(([id, n]) => n === topCount && Number(id) !== topId)
          .map(([id]) => playerInfo[Number(id)]?.name ?? `Player ${id}`),
        totalAdds,
      };
    })
    .sort((a, b) => b.totalAdds - a.totalAdds);

  const totalAdds = Object.values(playerAddCount).reduce((s, n) => s + n, 0);

  // Build trade history (two-team trades only; sort newest first)
  const trades: TradeEvent[] = [];
  const schedule = rawTrades.length > 0 ? await loadScheduleSeason() : null;
  const tradePeriodOf = (ms: number) =>
    (schedule && periodFromSchedule(ms, schedule.schedules)) ??
    periodOfDate(ms, currentScoringPeriod, Date.now());
  for (const tx of rawTrades) {
    const seenMovements = new Set<string>();
    const movements: { playerId: number; fromTeamId: number; toTeamId: number }[] = [];
    const drops = ((tx.items || []) as any[]).filter(item => item.type === 'DROP' && item.playerId);
    const droppedBy = (teamId: number) => drops
      .filter(item => item.fromTeamId === teamId)
      .map(item => playerInfo[item.playerId]?.name ?? `Player ${item.playerId}`);

    for (const item of (tx.items || []) as any[]) {
      if (!item.playerId || item.fromTeamId == null || item.toTeamId == null) continue;
      const itype = (item.type as string || '').toUpperCase();
      // Accept TRADED_AWAY directly. For TRADED_FOR, ESPN sets fromTeamId=sender,
      // toTeamId=receiver (same direction as TRADED_AWAY), so treat it the same way
      // but deduplicate by player+from+to in case both item types appear.
      if (!itype.includes('TRAD')) continue;
      // Skip TRADED_FOR if we already have the same movement from TRADED_AWAY
      const key = `${item.playerId}-${item.fromTeamId}-${item.toTeamId}`;
      if (seenMovements.has(key)) continue;
      seenMovements.add(key);
      movements.push({ playerId: item.playerId, fromTeamId: item.fromTeamId, toTeamId: item.toTeamId });
    }
    if (movements.length === 0) continue;
    const teamIdSet = new Set(movements.flatMap(m => [m.fromTeamId, m.toTeamId]));
    if (teamIdSet.size !== 2) continue; // skip multi-team or malformed trades
    const [teamAId, teamBId] = Array.from(teamIdSet) as [number, number];

    const makePlayer = (id: number): TradedPlayer => {
      const info = playerInfo[id] || { name: `Player ${id}`, proTeam: 'FA', position: 'F' };
      return { playerId: id, playerName: info.name, proTeam: info.proTeam, position: info.position };
    };

    const metaA = teamMeta[teamAId] || { name: `Team ${teamAId}`, owner: 'Unknown' };
    const metaB = teamMeta[teamBId] || { name: `Team ${teamBId}`, owner: 'Unknown' };

    const date = tx.processDate || tx.executionDate || 0;
    trades.push({
      tradeId: tx.id,
      date,
      tradePeriod: tradePeriodOf(date),
      teamA: { teamId: teamAId, teamName: metaA.name, ownerName: metaA.owner },
      teamB: { teamId: teamBId, teamName: metaB.name, ownerName: metaB.owner },
      teamAReceived: movements.filter(m => m.toTeamId === teamAId).map(m => makePlayer(m.playerId)),
      teamBReceived: movements.filter(m => m.toTeamId === teamBId).map(m => makePlayer(m.playerId)),
      teamADropped: droppedBy(teamAId),
      teamBDropped: droppedBy(teamBId),
    });
  }
  trades.sort((a, b) => b.date - a.date);

  // Trades tracker: each traded player's points before vs since the trade.
  if (trades.length > 0) {
    try {
      const ids = [...new Set(trades.flatMap(t => [...t.teamAReceived, ...t.teamBReceived].map(p => p.playerId)))];
      const { params, headers } = gameLogRequest(ids, SEASON);
      const cards = await espnFetch(params, headers);
      const linesById = new Map<number, GameLine[]>();
      for (const x of (cards?.players || []) as any[]) {
        if (x?.player?.id) linesById.set(x.player.id, gameLines(x.player, SEASON));
      }
      const proTeamOf = new Map<number, number>(
        ((cards?.players || []) as any[]).map(x => [x?.player?.id, x?.player?.proTeamId]),
      );
      for (const t of trades) {
        for (const p of [...t.teamAReceived, ...t.teamBReceived]) {
          const lines = linesById.get(p.playerId);
          const game = schedule?.schedules
            .find(s => s.proTeamId === proTeamOf.get(p.playerId))?.games
            .find(g => g.scoringPeriodId === t.tradePeriod);
          if (lines && t.tradePeriod != null) {
            p.tracker = trackPlayer(lines, firstDayAfter(t.tradePeriod, t.date, game?.dateMs ?? null));
          }
        }
      }
    } catch (err) {
      console.error('Trade tracker fetch failed:', err);
    }
  }

  const finalPeriod: number = statusData.status?.finalScoringPeriod || currentScoringPeriod;
  const asOfPeriod = Math.min(currentScoringPeriod, finalPeriod + 1);

  return { topAddedPlayers, addsByNbaTeam, byFantasyTeam, totalAdds, trades, asOfPeriod };
}

// ─── STATIC DATA ─────────────────────────────────────────────────────────────


export async function getRules(): Promise<RulesData> {
  const { default: data } = await import('@/data/rules.json');
  return data as RulesData;
}

/**
 * The raw league with every roster — input for a live week preview
 * (lib/week-projections.ts) when a week hasn't been frozen yet.
 * `scoringPeriodId`: rosters as of that day (default: ESPN's today).
 */
export async function getLeagueRosters(scoringPeriodId?: number): Promise<any> {
  const league = await espnFetch('?view=mTeam&view=mRoster&view=mMatchup' +
    (scoringPeriodId ? `&scoringPeriodId=${scoringPeriodId}` : ''));
  await attachInjuryDetails([league], (params, headers) => espnFetch(params, headers));
  return league;
}

// ─── PLAYER POOL (home page trends) ───────────────────────────────────────────

export interface PoolPlayer {
  playerId: number;
  name: string;
  proTeam: string;
  ownerName: string | null;
  seasonPts: number;
  gp: number;
  last30Pts: number;
  projPts: number;
}

/**
 * Every NBA player ESPN knows, with this league's fantasy points: season total
 * (00YYYY), last 30 days (03YYYY) and ESPN's season projection (10YYYY).
 * All three are ESPN's own `appliedTotal`, never recomputed.
 */
export async function getPlayerPool(): Promise<PoolPlayer[]> {
  const ids = { total: `00${SEASON}`, last30: `03${SEASON}`, proj: `10${SEASON}` };
  const [teamData, poolData] = await Promise.all([
    espnFetch('?view=mTeam', undefined, true),
    espnFetch('?view=kona_player_info', {
      'x-fantasy-filter': JSON.stringify({
        players: {
          limit: 2000,
          sortAppliedStatTotal: { sortAsc: false, sortPriority: 1, value: ids.proj },
          filterStatsForTopScoringPeriodIds: { value: 5, additionalValue: Object.values(ids) },
        },
      }),
    }, true),
  ]);

  const memberMap = buildMemberMap(teamData.members || []);
  const ownerByTeamId = new Map<number, string>(
    ((teamData.teams || []) as any[]).map(t => [t.id, resolveOwnerName(t.name || '', t.owners || [], memberMap)])
  );

  return ((poolData.players || []) as any[]).flatMap(entry => {
    const p = entry.player;
    if (!p) return [];
    const stat = (id: string) => (p.stats || []).find((s: any) => s.id === id);
    return [{
      playerId: p.id as number,
      name: p.fullName || `Player ${p.id}`,
      proTeam: PRO_TEAMS[p.proTeamId] || '',
      ownerName: ownerByTeamId.get(entry.onTeamId) ?? null,
      seasonPts: r1(stat(ids.total)?.appliedTotal ?? 0),
      gp: stat(ids.total)?.stats?.['42'] ?? 0,
      last30Pts: r1(stat(ids.last30)?.appliedTotal ?? 0),
      projPts: r1(stat(ids.proj)?.appliedTotal ?? 0),
    }];
  });
}
