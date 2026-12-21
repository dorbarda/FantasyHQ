/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NBAConferenceStanding, NBAStatLeader, NBAStatLeadersData } from './types';
import { CURRENT_SEASON, CURRENT_SEASON_LABEL } from './season';

const NBA_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  Referer: 'https://www.nba.com/',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
  Origin: 'https://www.nba.com',
};

const NBA_STATS_HEADERS = {
  ...NBA_HEADERS,
  'x-nba-stats-origin': 'stats',
  'x-nba-stats-token': 'true',
};

async function fetchWithTimeout(url: string, options: RequestInit, ms = 5000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}


export async function getNBAConferenceStandings(): Promise<{
  east: NBAConferenceStanding[];
  west: NBAConferenceStanding[];
}> {
  try {
    // ESPN public standings API — reliable server-side, no auth required
    const res = await fetchWithTimeout(
      `https://site.api.espn.com/apis/v2/sports/basketball/nba/standings?season=${CURRENT_SEASON}`,
      { headers: NBA_HEADERS, next: { revalidate: 3600 } }
    );
    if (!res.ok) return { east: [], west: [] };
    const data = await res.json();

    const east: NBAConferenceStanding[] = [];
    const west: NBAConferenceStanding[] = [];

    for (const conf of data.children ?? []) {
      const isEast =
        (conf.abbreviation as string)?.toLowerCase() === 'east' ||
        (conf.name as string)?.toLowerCase().includes('eastern');
      const arr = isEast ? east : west;

      for (const entry of conf.standings?.entries ?? []) {
        const team = entry.team ?? {};
        const statsMap: Record<string, any> = {};
        for (const s of entry.stats ?? []) {
          statsMap[s.name] = s;
        }

        const wins: number = statsMap['wins']?.value ?? 0;
        const losses: number = statsMap['losses']?.value ?? 0;
        const rank: number = statsMap['playoffSeed']?.value ?? arr.length + 1;
        const gbRaw = statsMap['gamesBehind']?.displayValue ?? '-';
        const l10 =
          statsMap['Last Ten Games']?.displayValue ??
          statsMap['last10']?.displayValue ??
          '';
        const streak = statsMap['streak']?.displayValue ?? '';

        arr.push({
          rank,
          teamTricode: (team.abbreviation as string) ?? '',
          teamCity: (team.location as string) ?? '',
          teamName: (team.name as string) ?? '',
          wins,
          losses,
          pct: wins + losses > 0 ? wins / (wins + losses) : 0,
          gb: gbRaw === '0' || gbRaw === '0.0' ? '-' : gbRaw,
          homeRecord:
            statsMap['Home']?.displayValue ??
            statsMap['homeRecord']?.displayValue ??
            '',
          awayRecord:
            statsMap['Away']?.displayValue ??
            statsMap['awayRecord']?.displayValue ??
            '',
          l10,
          streak,
          clinched: '',
        });
      }
    }

    east.sort((a, b) => a.rank - b.rank);
    west.sort((a, b) => a.rank - b.rank);

    return { east, west };
  } catch {
    return { east: [], west: [] };
  }
}

async function fetchStatLeaders(statCategory: string, top: number = 3): Promise<NBAStatLeader[]> {
  try {
    const url =
      `https://stats.nba.com/stats/leagueleaders?LeagueID=00&PerMode=PerGame` +
      `&Scope=S&Season=${CURRENT_SEASON_LABEL}&SeasonType=Regular+Season&StatCategory=${statCategory}`;
    const res = await fetchWithTimeout(url, {
      headers: NBA_STATS_HEADERS,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const resultSet = data.resultSet;
    if (!resultSet) return [];

    const headers: string[] = resultSet.headers;
    const rows: any[][] = resultSet.rowSet.slice(0, top);

    const idx = (name: string) => headers.indexOf(name);
    const statIdx = idx(statCategory);

    return rows.map((row, i) => ({
      rank: i + 1,
      playerId: row[idx('PLAYER_ID')] ?? 0,
      playerName: row[idx('PLAYER')] ?? '',
      team: row[idx('TEAM')] ?? '',
      gp: row[idx('GP')] ?? 0,
      value: row[statIdx] ?? 0,
    }));
  } catch {
    return [];
  }
}

export async function getNBAStatLeaders(): Promise<NBAStatLeadersData> {
  const [pts, reb, ast, stl, blk, tpm] = await Promise.all([
    fetchStatLeaders('PTS'),
    fetchStatLeaders('REB'),
    fetchStatLeaders('AST'),
    fetchStatLeaders('STL'),
    fetchStatLeaders('BLK'),
    fetchStatLeaders('FG3M'),
  ]);
  return { pts, reb, ast, stl, blk, tpm };
}
