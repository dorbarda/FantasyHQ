/**
 * Start-of-week matchup projections — frozen once per week so the matchup
 * pop-up can show, after the week ends, how the result compares with what
 * the rosters looked like before it began. Spec: docs/MATCHUP-DETAIL-SPEC.md.
 *
 * Pure — the Sunday script (scripts/freeze-week-projections.mts) does the I/O.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { buildDateIndex, nbaDate, type ProTeamSchedule } from './espn-schedule';

/** ESPN lineup slots that start: PG, SG, SF, PF, C, G, F, then 3× UTIL. */
const STARTING_SLOTS: Record<number, number> = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 11: 3 };
const SLOT_INSTANCES = Object.entries(STARTING_SLOTS)
  .flatMap(([slot, count]) => Array<number>(count).fill(Number(slot)));
const IR_SLOT = 13;
const POSITION: Record<number, string> = { 0: 'PG', 1: 'SG', 2: 'SF', 3: 'PF', 4: 'C' };

/** Weeks 1–2 use ESPN's season projection; from week 3 the last 15 days. */
export const PROJECTION_WEEKS = 2;

/**
 * Share of the last-15-days average in the blend, by week. Weeks 1–2: 0
 * (ESPN projection only); week 3: 40%; week 4: 80%; week 5 on: 100%.
 */
export function last15Weight(week: number): number {
  if (week <= PROJECTION_WEEKS) return 0;
  if (week === 3) return 0.4;
  if (week === 4) return 0.8;
  return 1;
}

export interface ProjectedPlayer {
  /** ESPN player id (for the headshot). */
  id?: number;
  name: string;
  pos: string;
  nba: string;
  status: string;
  onIR: boolean;
  avg: number;
  /** Startable games this week. */
  games: number;
  projected: number;
}

export interface TeamProjection {
  teamId: number;
  teamName: string;
  games: number;
  gamesLostToLineupLimit: number;
  projectedPoints: number;
  /** The 3 highest averages not on IR — how many games they get matters most. */
  keyPlayers: ProjectedPlayer[];
  injuries: { name: string; status: string; onIR: boolean }[];
  /** Whole roster, kept so roster moves during the week can be compared later. */
  roster: ProjectedPlayer[];
}

export interface WeekProjection {
  season: number;
  week: number;
  frozenAt: string;
  days: string[];
  averageSource: string;
  matchups: { home: TeamProjection; away: TeamProjection; actual: null | { home: number; away: number } }[];
}

/**
 * The player's fantasy points per game used for this week: a blend of ESPN's
 * projected average for the season (stat id `10{season}`) and the actual
 * average over the last 15 days (`02{season}`), weighted by last15Weight().
 * A player with no games in the last 15 days gets the projection only; a
 * player with no ESPN projection gets the last 15 days only.
 */
export function playerAverage(player: any, season: number, week: number): number {
  const stats: any[] = player?.stats || [];
  const byId = (id: string) => stats.find(s => s.id === id);
  const projection = byId(`10${season}`)?.appliedAverage ?? 0;
  const last15 = byId(`02${season}`)?.appliedAverage ?? 0;
  const w = last15Weight(week);
  if (w === 0 || last15 <= 0) return round1(projection);
  if (projection <= 0) return round1(last15);
  return round1(w * last15 + (1 - w) * projection);
}

/** Can every player in the list start at once? Bipartite matching onto the slots. */
export function allFit(eligible: Set<number>[]): boolean {
  const owner = new Array<number>(SLOT_INSTANCES.length).fill(-1);
  const place = (p: number, seen: Set<number>): boolean => {
    for (let i = 0; i < SLOT_INSTANCES.length; i++) {
      if (!eligible[p].has(SLOT_INSTANCES[i]) || seen.has(i)) continue;
      seen.add(i);
      if (owner[i] === -1 || place(owner[i], seen)) { owner[i] = p; return true; }
    }
    return false;
  };
  return eligible.every((_, p) => place(p, new Set()));
}

/**
 * First scoring period an OUT player can play again. ESPN's expected return
 * date (`injuryDetails.expectedReturnDate`, [y, m, d], from kona_playercard —
 * see lib/espn-injuries.ts) when it is after today; without one (or when it
 * has already passed but he's still OUT) he misses his team's next game only.
 * Everyone else: 0 (no limit).
 */
export function firstPlayableDay(
  player: any,
  teamGames: number[],
  today: number,
  dayOf: (date: string) => number | null,
): number {
  if ((player?.injuryStatus || 'ACTIVE') !== 'OUT') return 0;
  const r = player?.injuryDetails?.expectedReturnDate;
  if (Array.isArray(r) && r.length === 3) {
    const sp = dayOf(`${r[0]}-${String(r[1]).padStart(2, '0')}-${String(r[2]).padStart(2, '0')}`);
    if (sp !== null && sp > today) return sp;
  }
  const next = teamGames.filter(sp => sp >= today).sort((a, b) => a - b)[0];
  return next !== undefined ? next + 1 : today;
}

/**
 * Project one fantasy team for the week. On each day the players with a game
 * (not on IR, not OUT that day — see firstPlayableDay) start in order of average, as long as they still fit a slot; the rest are
 * games lost to the lineup limit. (Greedy is optimal here: which sets of
 * players can start together forms a matroid.)
 */
export function projectTeam(
  team: any,
  scoringPeriods: number[],
  schedules: ProTeamSchedule[],
  season: number,
  week: number,
  /**
   * Games-left mode: true for a player whose game that day has already
   * started. A starter who played keeps his lineup spot but his game no
   * longer counts; a bench player who played is simply done for the day.
   */
  hasPlayed?: (player: any, scoringPeriodId: number) => boolean,
  /** Today's scoring period — where an OUT player's "next game" starts. Default: from the clock. */
  today?: number,
): TeamProjection {
  // Scoring period ↔ date, from the schedule (null when it has no dates).
  const index = buildDateIndex(schedules);
  const anchorMs = index.anchor ? Date.parse(`${index.anchor}T00:00:00Z`) : null;
  const dayOf = (date: string) => anchorMs === null ? null
    : Math.round((Date.parse(`${date}T00:00:00Z`) - anchorMs) / 86_400_000) + 1;
  const todaySp = today ?? dayOf(nbaDate(Date.now())) ?? Math.min(...scoringPeriods);
  const playsOn = new Map<number, Set<number>>();
  const abbrev = new Map<number, string>();
  for (const s of schedules) {
    playsOn.set(s.proTeamId, new Set(s.games.map(g => g.scoringPeriodId)));
    abbrev.set(s.proTeamId, s.abbrev);
  }

  const players = (team.roster?.entries || []).map((entry: any) => {
    const p = entry.playerPoolEntry?.player || {};
    const slots: number[] = p.eligibleSlots || [];
    return {
      raw: p,
      starter: entry.lineupSlotId !== 12 && entry.lineupSlotId !== IR_SLOT,
      name: p.fullName || 'Unknown',
      pos: POSITION[slots.find(s => s in POSITION) ?? -1] ?? '',
      nba: abbrev.get(p.proTeamId) ?? '',
      status: p.injuryStatus || 'ACTIVE',
      onIR: entry.lineupSlotId === IR_SLOT,
      avg: playerAverage(p, season, week),
      games: 0,
      projected: 0,
      eligible: new Set(slots),
      proTeamId: p.proTeamId as number,
      from: 0,
    };
  });

  for (const p of players) {
    p.from = firstPlayableDay(p.raw, [...(playsOn.get(p.proTeamId) ?? [])], todaySp, dayOf);
  }

  let lost = 0;
  for (const sp of scoringPeriods) {
    const withGame = players.filter((p: any) => !p.onIR && playsOn.get(p.proTeamId)?.has(sp));
    const played = new Set(hasPlayed ? withGame.filter((p: any) => hasPlayed(p.raw, sp)) : []);
    const starting: typeof players = withGame.filter((p: any) => played.has(p) && p.starter);
    // OUT players miss their next game and any before ESPN's return date;
    // one who already played still holds his spot.
    const playing = withGame
      .filter((p: any) => !played.has(p) && sp >= p.from)
      .sort((a: any, b: any) => b.avg - a.avg);
    for (const p of playing) {
      if (allFit([...starting, p].map((x: any) => x.eligible))) { starting.push(p); p.games++; }
      else lost++;
    }
  }

  const roster: ProjectedPlayer[] = players.map((p: any) => ({
    id: p.raw?.id, name: p.name, pos: p.pos, nba: p.nba, status: p.status, onIR: p.onIR,
    avg: p.avg, games: p.games, projected: round1(p.avg * p.games),
  }));

  return {
    teamId: team.id,
    teamName: (team.name || `Team ${team.id}`).trim(),
    games: roster.reduce((n, p) => n + p.games, 0),
    gamesLostToLineupLimit: lost,
    projectedPoints: round1(roster.reduce((n, p) => n + p.avg * p.games, 0)),
    keyPlayers: roster.filter(p => !p.onIR).sort((a, b) => b.avg - a.avg).slice(0, 3),
    injuries: roster
      .filter(p => p.status !== 'ACTIVE')
      .map(({ name, status, onIR }) => ({ name, status, onIR })),
    roster,
  };
}

/**
 * Rest of the week for one team: today with today's roster (games already
 * started don't count), later days with tomorrow's roster. ESPN keeps
 * "today" on the US day until it closes overnight, so a pickup made after
 * tonight's games — e.g. an Israel-morning add — only shows on tomorrow's
 * roster (`?scoringPeriodId=today+1`). `nextTeam` missing → today's roster.
 */
export function projectRestOfWeek(
  todayTeam: any,
  nextTeam: any | undefined,
  today: number,
  remaining: number[],
  schedules: ProTeamSchedule[],
  season: number,
  week: number,
  hasPlayed?: (player: any, scoringPeriodId: number) => boolean,
): { games: number; projectedPoints: number; roster: ProjectedPlayer[] } {
  const parts = [
    projectTeam(todayTeam, remaining.filter(sp => sp <= today), schedules, season, week, hasPlayed, today),
    projectTeam(nextTeam ?? todayTeam, remaining.filter(sp => sp > today), schedules, season, week, hasPlayed, today),
  ];
  return {
    games: parts[0].games + parts[1].games,
    projectedPoints: round1(parts[0].projectedPoints + parts[1].projectedPoints),
    roster: [...parts[0].roster, ...parts[1].roster],
  };
}

/**
 * The week the Sunday job should freeze now: the one starting today or
 * tomorrow (US day) whose first game hasn't tipped off. Null when there is
 * none — GitHub can run the job hours late, and on a Monday "the next week
 * that hasn't started" is a whole week too early.
 */
export function weekToFreeze(
  weeks: Record<number, number[]>,
  schedules: ProTeamSchedule[],
  nowMs: number,
): number | null {
  const index = buildDateIndex(schedules);
  const today = nbaDate(nowMs);
  const tomorrow = nbaDate(nowMs + 86_400_000);
  for (const week of Object.keys(weeks).map(Number).sort((a, b) => a - b)) {
    const first = index.dateFor(weeks[week][0]);
    if (first !== today && first !== tomorrow) continue;
    const days = new Set(weeks[week]);
    const started = schedules.some(s => s.games.some(g =>
      days.has(g.scoringPeriodId) && g.dateMs !== null && g.dateMs <= nowMs));
    if (!started) return week;
  }
  return null;
}

/** All of one week's head-to-head matchups from an ESPN mTeam+mRoster+mMatchup response. */
export function buildWeekProjection(
  league: any,
  week: number,
  scoringPeriods: number[],
  days: string[],
  schedules: ProTeamSchedule[],
  season: number,
  frozenAt: string,
): WeekProjection {
  const teams = new Map<number, TeamProjection>();
  for (const t of league.teams || []) {
    teams.set(t.id, projectTeam(t, scoringPeriods, schedules, season, week));
  }
  const matchups = (league.schedule || [])
    .filter((m: any) => m.matchupPeriodId === week && teams.has(m.home?.teamId) && teams.has(m.away?.teamId))
    .map((m: any) => ({ home: teams.get(m.home.teamId)!, away: teams.get(m.away.teamId)!, actual: null }));

  return {
    season,
    week,
    frozenAt,
    days,
    averageSource: averageSourceLabel(season, week),
    matchups,
  };
}

function averageSourceLabel(season: number, week: number): string {
  const w = last15Weight(week);
  if (w === 0) return `ESPN ${season - 1}-${String(season).slice(2)} projected average`;
  if (w === 1) return 'Average over the last 15 days (ESPN projection if no games in that window)';
  const pct = Math.round(w * 100);
  return `${100 - pct}% ESPN projected average + ${pct}% last 15 days ` +
    '(ESPN projection alone if no games in that window)';
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

const STATUS_LABEL: Record<string, string> = { DAY_TO_DAY: 'day-to-day', OUT: 'out', SUSPENSION: 'suspended' };

/**
 * Up to 3 short notes for the matchup pop-up, most telling first: a games
 * gap, a team's best player with few games, injuries outside IR, and games
 * lost to the lineup limit.
 */
export function watchNotes(a: TeamProjection, b: TeamProjection): string[] {
  const notes: string[] = [];

  const gap = a.games - b.games;
  if (Math.abs(gap) >= 2) {
    const [more, less] = gap > 0 ? [a, b] : [b, a];
    notes.push(`${more.teamName} has ${Math.abs(gap)} more games (${more.games} vs ${less.games}).`);
  }
  for (const t of [a, b]) {
    const star = t.keyPlayers[0];
    if (star && star.games <= 2) {
      notes.push(`${star.name}, ${t.teamName}'s top player, plays only ${star.games} game${star.games === 1 ? '' : 's'}.`);
    }
  }
  for (const t of [a, b]) {
    const hurt = t.injuries.filter(i => !i.onIR);
    if (hurt.length > 0) {
      notes.push(`${t.teamName}: ${hurt.map(i => `${i.name} (${STATUS_LABEL[i.status] ?? i.status.toLowerCase()})`).join(', ')}.`);
    }
  }
  for (const t of [a, b]) {
    if (t.gamesLostToLineupLimit > 0) {
      const n = t.gamesLostToLineupLimit;
      notes.push(`${t.teamName} loses ${n} game${n === 1 ? '' : 's'} to the 10-player lineup limit.`);
    }
  }
  return notes.slice(0, 3);
}

/** The frozen projection for a head-to-head pair, sides swapped to match. */
export function findMatchupProjection(
  projection: WeekProjection | null,
  homeTeamId: number,
  awayTeamId: number,
): { home: TeamProjection; away: TeamProjection } | null {
  for (const m of projection?.matchups ?? []) {
    if (m.home.teamId === homeTeamId && m.away.teamId === awayTeamId) return { home: m.home, away: m.away };
    if (m.home.teamId === awayTeamId && m.away.teamId === homeTeamId) return { home: m.away, away: m.home };
  }
  return null;
}

/**
 * Write the final scores into a frozen week once ESPN has decided each
 * matchup. Only empty `actual` fields are filled — frozen numbers never change.
 * Returns how many matchups were filled.
 */
export function fillActuals(projection: WeekProjection, league: any): number {
  let filled = 0;
  for (const m of projection.matchups) {
    if (m.actual) continue;
    const espn = (league.schedule || []).find((s: any) =>
      s.matchupPeriodId === projection.week &&
      ((s.home?.teamId === m.home.teamId && s.away?.teamId === m.away.teamId) ||
       (s.home?.teamId === m.away.teamId && s.away?.teamId === m.home.teamId)));
    if (!espn || (espn.winner !== 'HOME' && espn.winner !== 'AWAY' && espn.winner !== 'TIE')) continue;
    const swapped = espn.home.teamId !== m.home.teamId;
    const homePts = round1((swapped ? espn.away : espn.home).totalPoints ?? 0);
    const awayPts = round1((swapped ? espn.home : espn.away).totalPoints ?? 0);
    m.actual = { home: homePts, away: awayPts };
    filled++;
  }
  return filled;
}
