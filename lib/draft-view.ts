/**
 * What the Draft page shows, worked out from the draft boards. Pure.
 * Before a season starts the same views use ESPN's projection (`decision`)
 * instead of the finish (`result`).
 */
import { canonicalOwner } from './owners';
import type { DraftBoardData, DraftPick } from './types';

/** Manager scores and highlight picks only count these rounds (late picks are noise). */
export const SCORE_ROUNDS = 10;

export const pickValue = (data: DraftBoardData, p: DraftPick) => (data.hasStats ? p.result : p.decision);
export const pickRank = (data: DraftBoardData, p: DraftPick) => (data.hasStats ? p.actualRank : p.projRank);

/** Places gained or lost, in five steps. Same limits everywhere. */
export type PickTone = 'up2' | 'up1' | 'same' | 'down1' | 'down2' | 'none';

export function toneOf(value: number | null): PickTone {
  if (value == null) return 'none';
  if (value >= 10) return 'up2';
  if (value >= 4) return 'up1';
  if (value >= -3) return 'same';
  return value >= -10 ? 'down1' : 'down2';
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function extreme(data: DraftBoardData, picks: DraftPick[], which: 'best' | 'worst'): DraftPick | null {
  const sign = which === 'best' ? 1 : -1;
  let found: DraftPick | null = null;
  for (const p of picks) {
    const v = pickValue(data, p);
    if (p.round > SCORE_ROUNDS || v == null) continue;
    if (!found || sign * v > sign * (pickValue(data, found) as number)) found = p;
  }
  return found;
}

export const extremePick = (data: DraftBoardData, which: 'best' | 'worst') => extreme(data, data.picks, which);

export interface DraftTeamView {
  teamId: number;
  owner: string;
  teamName: string;
  /** Sum over rounds 1..SCORE_ROUNDS of (pick value − that round's median). */
  score: number;
  best: DraftPick | null;
  worst: DraftPick | null;
  /** All picks, in draft order. */
  picks: DraftPick[];
}

/** Teams ranked by draft score, best first. */
export function draftTeams(data: DraftBoardData): DraftTeamView[] {
  const medians = new Map<number, number>();
  for (let r = 1; r <= SCORE_ROUNDS; r++) {
    medians.set(r, median(data.picks.flatMap(p => (p.round === r ? pickValue(data, p) ?? [] : []))));
  }
  return data.teams.map(t => {
    const picks = data.picks.filter(p => p.teamId === t.teamId).sort((a, b) => a.overallPick - b.overallPick);
    const score = picks.reduce((sum, p) => {
      const v = pickValue(data, p);
      return p.round > SCORE_ROUNDS || v == null ? sum : sum + v - (medians.get(p.round) ?? 0);
    }, 0);
    return {
      teamId: t.teamId, owner: canonicalOwner(t.ownerName), teamName: t.teamName, score, picks,
      best: extreme(data, picks, 'best'), worst: extreme(data, picks, 'worst'),
    };
  }).sort((a, b) => b.score - a.score);
}

// Cartoons are drawn per person, so old seasons and renamed teams still get one.
const OWNER_TEAM: Record<string, string> = {
  'Dor Barda': 'Nordau Peaky Blinder',
  'Dor Gelless': "Flint Tropics 70's Show",
  'Ilay Mendel': 'King Ozniyon',
  'Omer Rosenberg': 'Inglourious Basterds',
  'Yoav Coracos': 'Team Mamba Forever',
  'Amir Ben Izhak': "Libi's Legacy",
  'Barak Miller': 'Team Miller',
  'Yuval Halevy': "League's American Problem",
  'Yotam Goldin': 'PlottKe',
  'Nir Zele': 'Slotzki',
};

/** The team name whose cartoon belongs to this person ('' = no cartoon). */
export const ownerTeamName = (owner: string) => OWNER_TEAM[canonicalOwner(owner)] ?? '';

export interface PlayerDraftSeason {
  year: number;
  seasonLabel: string;
  owner: string;
  pick: number;
  rank: number | null;
  value: number | null;
  didNotPlay: boolean;
  live: boolean;
  projected: boolean;
}

export interface PlayerHistory {
  playerId: number;
  /** Name, position and NBA team as of the newest draft. */
  name: string;
  position: string;
  proTeam: string;
  /** Every name ESPN has used for this player, for search. */
  names: string[];
  avgPick: number;
  /** Drafts where the finish was better than the pick. */
  beat: number;
  /** Newest first. */
  seasons: PlayerDraftSeason[];
}

/** One history per player id (names change between seasons), lowest average pick first. */
export function playerHistories(boards: DraftBoardData[]): PlayerHistory[] {
  const map = new Map<number, PlayerHistory>();
  for (const data of [...boards].sort((a, b) => b.year - a.year)) {
    for (const p of data.picks) {
      let h = map.get(p.playerId);
      if (!h) {
        h = { playerId: p.playerId, name: p.playerName, position: p.position, proTeam: p.proTeam, names: [], avgPick: 0, beat: 0, seasons: [] };
        map.set(p.playerId, h);
      }
      if (!h.names.includes(p.playerName)) h.names.push(p.playerName);
      h.seasons.push({
        year: data.year, seasonLabel: data.seasonLabel, owner: canonicalOwner(p.ownerName),
        pick: p.overallPick, rank: pickRank(data, p), value: pickValue(data, p),
        didNotPlay: p.didNotPlay, live: data.inProgress, projected: !data.hasStats,
      });
    }
  }
  const list = [...map.values()];
  for (const h of list) {
    h.avgPick = h.seasons.reduce((s, x) => s + x.pick, 0) / h.seasons.length;
    h.beat = h.seasons.filter(x => !x.projected && (x.value ?? 0) > 0).length;
  }
  return list.sort((a, b) => a.avgPick - b.avgPick);
}
