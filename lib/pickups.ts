/**
 * What each manager's pickups gave him in one matchup week, and the games
 * that cost a starter points. Pure: lib/espn.ts feeds it the per-day rosters
 * and transactions it already loads. Spec: docs/RECAP-SPEC.md §8.
 *
 * ESPN doesn't publish pickup points, so they are rebuilt here: a pickup is a
 * player who was not on the roster the day before and has an executed ADD.
 * Trades have no ADD, so they never count.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { dayStatLine, isStarter, playedOnDay } from './lineup';
import type { NegativeGame, PickupPlayer, PickupTeam, WeekPickups } from './types';

/** Every team's roster entries on one day, keyed by team id. */
export interface RosterDay {
  scoringPeriodId: number;
  teams: Record<number, any[]>;
}

export interface RosterAdd {
  teamId: number;
  playerId: number;
  scoringPeriodId: number;
}

type TeamMeta = Record<number, { name: string; owner: string }>;

const round1 = (n: number) => Math.round(n * 10) / 10;
const playerOf = (entry: any) => entry?.playerPoolEntry?.player;
const idsOn = (day: RosterDay, teamId: number) =>
  new Set<number>((day.teams[teamId] ?? []).map(e => playerOf(e)?.id).filter(Boolean));

/** Executed free-agent and waiver adds. */
export function addsFromTransactions(transactions: any[]): RosterAdd[] {
  const seen = new Set<string>();
  const out: RosterAdd[] = [];
  for (const tx of transactions) {
    if (tx?.status !== 'EXECUTED' || seen.has(tx.id)) continue;
    seen.add(tx.id);
    for (const item of (tx.items || []) as any[]) {
      if (item.type !== 'ADD' || !item.playerId || !(item.toTeamId > 0)) continue;
      out.push({ teamId: item.toTeamId, playerId: item.playerId, scoringPeriodId: tx.scoringPeriodId });
    }
  }
  return out;
}

export function weekPickups({ before, days, adds, teams, scores, proTeams }: {
  /** Rosters the day before the week; null in week 1, where day 1 is the baseline. */
  before: RosterDay | null;
  /** Every day of the week, in order. */
  days: RosterDay[];
  adds: RosterAdd[];
  teams: TeamMeta;
  /** Team id → final score. Only teams listed here get a row. */
  scores: Record<number, number>;
  proTeams: Record<number, string>;
}): WeekPickups {
  const addKeys = new Set(adds.map(a => `${a.teamId}:${a.playerId}:${a.scoringPeriodId}`));
  const rows: PickupTeam[] = [];
  const players: PickupPlayer[] = [];

  for (const teamId of Object.keys(scores).map(Number)) {
    const meta = teams[teamId] ?? { name: '?', owner: '?' };
    const byPlayer = new Map<number, PickupPlayer>();
    let held = new Set<number>(); // pickups on the roster right now
    let pickups = 0;
    let prev = before ?? days[0];

    for (const day of days) {
      const today = idsOn(day, teamId);
      const yesterday = idsOn(prev, teamId);
      held = new Set([...held].filter(id => today.has(id)));
      for (const id of today) {
        if (yesterday.has(id)) continue;
        // An add made after the day's games lands on the next day's roster.
        const sp = day.scoringPeriodId;
        if (!addKeys.has(`${teamId}:${id}:${sp}`) && !addKeys.has(`${teamId}:${id}:${sp - 1}`)) continue;
        held.add(id);
        pickups++;
      }
      for (const entry of day.teams[teamId] ?? []) {
        const p = playerOf(entry);
        if (!p || !held.has(p.id) || !isStarter(entry) || !playedOnDay(entry, day.scoringPeriodId)) continue;
        const line = byPlayer.get(p.id) ?? {
          playerId: p.id, playerName: p.fullName || '?', proTeam: proTeams[p.proTeamId] || 'FA',
          ownerName: meta.owner, teamName: meta.name, points: 0, games: 0,
        };
        line.points += dayStatLine(entry, day.scoringPeriodId)?.appliedTotal || 0;
        line.games += 1;
        byPlayer.set(p.id, line);
      }
      prev = day;
    }

    const mine = [...byPlayer.values()];
    const points = mine.reduce((s, p) => s + p.points, 0);
    const games = mine.reduce((s, p) => s + p.games, 0);
    players.push(...mine);
    rows.push({
      ownerName: meta.owner, teamName: meta.name, pickups, games,
      points: round1(points),
      avgPoints: games > 0 ? round1(points / games) : null,
      share: scores[teamId] > 0 ? round1((points / scores[teamId]) * 100) : 0,
    });
  }

  rows.sort((a, b) => b.points - a.points || a.games - b.games || a.ownerName.localeCompare(b.ownerName));
  const rounded = players.map(p => ({ ...p, points: round1(p.points) }));
  const top = Math.max(0, ...rounded.map(p => p.points));
  return { teams: rows, best: top > 0 ? rounded.filter(p => p.points === top) : [] };
}

/** Every game a starter finished below zero, worst first. Bench and IR don't count. */
export function negativeGames(days: RosterDay[], teams: TeamMeta, proTeams: Record<number, string>): NegativeGame[] {
  const out: NegativeGame[] = [];
  for (const day of days) {
    for (const [teamId, entries] of Object.entries(day.teams)) {
      const meta = teams[Number(teamId)] ?? { name: '?', owner: '?' };
      for (const entry of entries) {
        const p = playerOf(entry);
        const points = dayStatLine(entry, day.scoringPeriodId)?.appliedTotal || 0;
        if (!p || !isStarter(entry) || points >= 0) continue;
        out.push({
          playerId: p.id, playerName: p.fullName || '?', proTeam: proTeams[p.proTeamId] || 'FA',
          ownerName: meta.owner, teamName: meta.name,
          fantasyPoints: round1(points), scoringPeriodId: day.scoringPeriodId,
        });
      }
    }
  }
  return out.sort((a, b) => a.fantasyPoints - b.fantasyPoints || a.scoringPeriodId - b.scoringPeriodId);
}
