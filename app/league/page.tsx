import { hasEspnCredentials, getStandings, getPlayoffBracket } from '@/lib/espn';
import standingsJson from '@/data/standings.json';
import { readSnapshot } from '@/lib/snapshots';
import { computePowerRankings } from '@/lib/power-rankings';
import type { MatchupDepthData, StandingEntry, PlayoffBracketData } from '@/lib/types';
import StandingsTable from '@/components/StandingsTable';
import PlayoffBracket from '@/components/PlayoffBracket';
import SeasonTopWeeklyScores from '@/components/SeasonTopWeeklyScores';
import SeasonTopManagerWeeks from '@/components/SeasonTopManagerWeeks';
import { loadSeasonTopWeeklyScores, loadSeasonTopManagerWeeks } from '@/lib/recap-data';

export const revalidate = 1800;

export default async function LeaguePage() {
  let standings: StandingEntry[] = standingsJson as StandingEntry[];
  let bracket: PlayoffBracketData | null = null;

  const espnResult = await Promise.allSettled([
    hasEspnCredentials()
      ? (async () => {
          const [s, b] = await Promise.all([getStandings(), getPlayoffBracket()]);
          return { standings: s, bracket: b };
        })()
      : Promise.resolve(null),
  ]);

  const result = espnResult[0];
  if (result.status === 'fulfilled' && result.value) {
    standings = result.value.standings;
    bracket = result.value.bracket;
  }

  // ESPN has no power rank mid-season, so use the site's own (same as Home).
  const depth = readSnapshot<MatchupDepthData>('matchup-depth');
  const power = new Map(
    (depth ? computePowerRankings(depth.data.rows).entries : []).map((e) => [e.teamId, e.rank]),
  );
  standings = standings.map((s) => ({ ...s, powerRank: power.get(s.teamId) }));

  const played = Math.max(0, ...standings.map((s) => s.wins + s.losses));
  const week: number | null = played > 0 ? played : null; // null = pre-season

  const [topWeeklyScores, topManagerWeeks] = await Promise.all([
    loadSeasonTopWeeklyScores(),
    loadSeasonTopManagerWeeks(),
  ]);

  const isPlayoffs = bracket?.isPlayoffs ?? false;

  return (
    <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
      {isPlayoffs && bracket ? (
        <PlayoffBracket data={bracket} />
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <h1 className="type-page-title text-foreground">Standings</h1>
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-positive-bright opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-positive-bright" />
              </span>
              <span className="text-[12px] font-semibold text-positive-bright">
                {week === null ? 'Pre-season' : `Live · Week ${week}`}
              </span>
            </div>
          </div>
          <StandingsTable standings={standings} />
          {(topWeeklyScores.length > 0 || topManagerWeeks.length > 0) && (
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-4 items-start">
              <SeasonTopWeeklyScores scores={topWeeklyScores} />
              <SeasonTopManagerWeeks weeks={topManagerWeeks} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
