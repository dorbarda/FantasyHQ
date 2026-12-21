/** Numbers for the Analysis page. Every figure comes from finished matchups. */
import type { MatchupDepthRow } from './types';

export interface TeamAnalysis {
  teamId: string;
  teamName: string;
  ownerName: string;
  wins: number;
  losses: number;
  average: number;
  best: number;
  bestWeek: number;
  worst: number;
  worstWeek: number;
  /** Standard deviation of the weekly scores; lower = steadier. */
  swing: number;
  playersPerDay: number;
  /** All points ÷ all players who played (same method as the power rankings). */
  perPlayer: number;
  pointsFor: number;
  pointsAgainst: number;
  /** Wins "deserved": share of the other teams outscored, summed over weeks. */
  expectedWins: number;
  luck: number;
  /** Luck without the latest week; null in week 1. */
  lastWeekLuck: number | null;
  /** Points per player in each finished week, oldest first. */
  form: number[];
}

export interface WeekScore {
  teamName: string;
  ownerName: string;
  week: number;
  score: number;
  opponentName: string;
  opponentScore: number;
  won: boolean;
}

export interface Analysis {
  weeks: number;
  leagueAverage: number;
  highScore: number;
  /** Sorted by average weekly score, best first. */
  teams: TeamAnalysis[];
  highest: WeekScore[];
  lowest: WeekScore[];
  biggestWins: WeekScore[];
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => (values.length ? sum(values) / values.length : 0);

/** All points ÷ all players who played. Weeks with no roster data are left out of both. */
export function pointsPerPlayer(rows: MatchupDepthRow[]): number {
  const counted = rows.filter(r => r.totalPlayers > 0);
  const players = sum(counted.map(r => r.totalPlayers));
  return players > 0 ? sum(counted.map(r => r.teamScore)) / players : 0;
}

export function computeAnalysis(rows: MatchupDepthRow[]): Analysis | null {
  const done = rows.filter(r => r.won !== null);
  if (done.length === 0) return null;
  const weeks = [...new Set(done.map(r => r.matchupPeriod))].sort((a, b) => a - b);
  const latest = weeks[weeks.length - 1];

  const expected = (teamId: string, inWeeks: number[]) => sum(inWeeks.map(week => {
    const all = done.filter(r => r.matchupPeriod === week);
    const mine = all.find(r => r.teamId === teamId);
    if (!mine || all.length < 2) return 0;
    return all.filter(r => r.teamId !== teamId && r.teamScore < mine.teamScore).length / (all.length - 1);
  }));

  const teams = [...new Set(done.map(r => r.teamId))].map((teamId): TeamAnalysis => {
    const mine = done.filter(r => r.teamId === teamId).sort((a, b) => a.matchupPeriod - b.matchupPeriod);
    const scores = mine.map(r => r.teamScore);
    const average = mean(scores);
    const best = mine.reduce((a, b) => (b.teamScore > a.teamScore ? b : a));
    const worst = mine.reduce((a, b) => (b.teamScore < a.teamScore ? b : a));
    const wins = mine.filter(r => r.won).length;
    const expectedWins = expected(teamId, weeks);
    const earlier = weeks.filter(w => w < latest);
    return {
      teamId,
      teamName: mine[mine.length - 1].teamName,
      ownerName: mine[0].ownerName,
      wins,
      losses: mine.length - wins,
      average,
      best: best.teamScore,
      bestWeek: best.matchupPeriod,
      worst: worst.teamScore,
      worstWeek: worst.matchupPeriod,
      swing: Math.sqrt(mean(scores.map(s => (s - average) ** 2))),
      playersPerDay: mean(mine.map(r => r.totalPlayers / (r.dailyPlayers.length || 1))),
      perPlayer: pointsPerPlayer(mine),
      pointsFor: sum(scores),
      pointsAgainst: sum(mine.map(r => r.opponentScore)),
      expectedWins,
      luck: wins - expectedWins,
      lastWeekLuck: earlier.length
        ? mine.filter(r => r.won && r.matchupPeriod < latest).length - expected(teamId, earlier)
        : null,
      form: mine.filter(r => r.totalPlayers > 0).map(r => r.teamScore / r.totalPlayers),
    };
  }).sort((a, b) => b.average - a.average);

  const all: WeekScore[] = done.map(r => ({
    teamName: r.teamName, ownerName: r.ownerName, week: r.matchupPeriod, score: r.teamScore,
    opponentName: r.opponentName, opponentScore: r.opponentScore, won: r.won === true,
  }));
  const margin = (e: WeekScore) => e.score - e.opponentScore;

  return {
    weeks: weeks.length,
    leagueAverage: mean(all.map(e => e.score)),
    highScore: Math.max(...all.map(e => e.score)),
    teams,
    highest: [...all].sort((a, b) => b.score - a.score).slice(0, 5),
    lowest: [...all].sort((a, b) => a.score - b.score).slice(0, 5),
    biggestWins: all.filter(e => e.won).sort((a, b) => margin(b) - margin(a)).slice(0, 5),
  };
}

/** Warns that "worst week" reflects the NBA schedule when a short week is most teams' worst. */
export function shortWeekNote(rows: MatchupDepthRow[], teams: TeamAnalysis[]): string | null {
  let note: string | null = null;
  let most = 0;
  for (const week of new Set(teams.map(t => t.worstWeek))) {
    const inWeek = rows.filter(r => r.matchupPeriod === week && r.won !== null);
    const days = Math.max(0, ...inWeek.map(r => r.dailyPlayers.length));
    let empty = 0;
    for (let d = 0; d < days; d++) if (inWeek.every(r => !r.dailyPlayers[d])) empty++;
    const worstFor = teams.filter(t => t.worstWeek === week).length;
    if (empty > 0 && worstFor * 2 > teams.length && worstFor > most) {
      most = worstFor;
      note = `Week ${week} was short: on ${empty} ${empty === 1 ? 'day' : 'days'} nobody in the league played. It is the worst week of ${worstFor} teams.`;
    }
  }
  return note;
}
