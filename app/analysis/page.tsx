import { hasEspnCredentials, getMatchupDepth, getStatsData } from '@/lib/espn';
import { readSnapshot } from '@/lib/snapshots';
import { CURRENT_SEASON_DISPLAY } from '@/lib/season';
import type { MatchupDepthData, MatchupDepthRow, StatsData } from '@/lib/types';
import statsJson from '@/data/stats.json';
import { computeAnalysis, shortWeekNote, type TeamAnalysis } from '@/lib/analysis';
import { computeCategoryProfile } from '@/lib/category-profile';
import { computePowerRankings } from '@/lib/power-rankings';
import { StickerPic, type Tone } from '@/components/Portrait';
import FormSheet from '@/components/analysis/FormSheet';
import LuckSheet, { luckTone } from '@/components/analysis/LuckSheet';
import SeasonSheet from '@/components/analysis/SeasonSheet';
import StrengthsSheet from '@/components/analysis/StrengthsSheet';
import WeekLists from '@/components/analysis/WeekLists';
import { signed, whole } from '@/components/analysis/shared';

export const revalidate = 1800;

const JUMPS = [['hot', 'Hot'], ['luck', 'Luck'], ['season', 'Season'], ['strengths', 'Strengths'], ['weeks', 'Weeks']];

function Sticker({ team, label, value, unit, detail, tone }: {
  team: TeamAnalysis; label: string; value: string; unit?: string; detail: string; tone: Tone;
}) {
  return (
    <li className="sticker !pb-3">
      <StickerPic teamName={team.teamName} ownerName={team.ownerName} tone={tone}>
        <p className="px-2.5 pt-1.5 text-[34px] font-extrabold leading-tight tracking-tight tabular-nums">
          {value}
          {unit && <span className="block text-[14px] font-semibold tracking-normal sm:ml-1.5 sm:inline">{unit}</span>}
        </p>
      </StickerPic>
      <p className="px-2 pt-2.5 text-[14px] text-foreground-strong">{label}</p>
      <p className="px-2 text-[17px] font-bold leading-snug">{team.ownerName}</p>
      <p className="px-2 pt-0.5 text-[14px] leading-snug text-foreground-secondary">{detail}</p>
    </li>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function AnalysisPage() {
  const depthSnap = readSnapshot<MatchupDepthData>('matchup-depth');
  const statsSnap = readSnapshot<StatsData>('stats');

  if (!depthSnap && !statsSnap && !hasEspnCredentials()) {
    return (
      <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="type-page-title text-foreground mb-2">Analysis</h1>
        <p className="type-page-subtitle mt-1">ESPN credentials required.</p>
      </div>
    );
  }

  let error = false;
  let result: ReturnType<typeof computeAnalysis> = null;
  let rows: MatchupDepthRow[] = [];
  let statsData: StatsData = statsSnap ? statsSnap.data : (statsJson as StatsData);

  if (depthSnap && depthSnap.data.rows.length > 0) {
    rows = depthSnap.data.rows;
    result = computeAnalysis(rows);
  }

  if ((!result || !statsSnap) && hasEspnCredentials()) {
    const [depthData, fetchedStats] = await Promise.allSettled([
      result ? null : getMatchupDepth(),
      statsSnap ? null : getStatsData(),
    ]);
    if (depthData.status === 'fulfilled' && depthData.value && depthData.value.rows.length > 0) {
      rows = depthData.value.rows;
      result = computeAnalysis(rows);
    }
    if (fetchedStats.status === 'fulfilled' && fetchedStats.value) {
      statsData = fetchedStats.value;
    }
    if (depthData.status === 'rejected') {
      console.error('Analysis depth fetch failed:', depthData.reason);
      error = true;
    }
  }

  // Category ranks are all ties until a game is played — don't chart them.
  const categoryProfile = statsData.matchesPlayed > 0 && statsData.seasonStats.length > 0
    ? computeCategoryProfile(statsData.seasonStats)
    : null;

  if (!result) {
    return (
      <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="type-page-title text-foreground mb-2">Analysis</h1>
        {error ? (
          <p className="type-page-subtitle mt-1">Could not load data — try again later.</p>
        ) : (
          <section className="bg-surface-secondary border border-border rounded-xl px-4 py-6 mt-4 text-center">
            <p className="text-[15px] font-bold text-foreground">Season starts soon</p>
            <p className="text-[12px] text-secondary mt-1">
              Analysis appears once the first week of the {CURRENT_SEASON_DISPLAY} season is complete.
            </p>
          </section>
        )}
        {categoryProfile && <div className="mt-4"><StrengthsSheet profile={categoryProfile} order={[]} /></div>}
      </div>
    );
  }

  const { teams, weeks } = result;
  const power = computePowerRankings(rows);
  const form = new Map(teams.map(t => [t.teamId, t.form]));
  const top = (by: (t: TeamAnalysis) => number) => teams.reduce((a, b) => (by(b) > by(a) ? b : a));
  const luckiest = top(t => t.luck);
  const unluckiest = top(t => -t.luck);
  const perPlayer = top(t => t.perPlayer);
  const steadiest = top(t => -t.swing);
  const wonDeserved = (t: TeamAnalysis) => `Won ${t.wins}, deserved ${t.expectedWins.toFixed(1)}`;

  return (
    <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
      <h1 className="type-page-title text-foreground">Analysis</h1>
      <p className="type-page-subtitle mt-1">
        After {weeks} week{weeks === 1 ? '' : 's'}. A team scores {whole(result.leagueAverage)} in an average week. The season high is {whole(result.highScore)}.
      </p>

      <nav aria-label="Analysis sections" className="mt-4 flex flex-wrap gap-1.5 lg:hidden">
        {JUMPS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-md border border-border-strong bg-surface px-3 py-2 text-[14px] font-semibold text-foreground">{label}</a>
        ))}
      </nav>

      <div className="mt-4 space-y-4">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Sticker team={luckiest} label="Luckiest" value={signed(luckiest.luck)} unit="wins" detail={wonDeserved(luckiest)} tone={luckTone(luckiest.luck)} />
          <Sticker team={unluckiest} label="Unluckiest" value={signed(unluckiest.luck)} unit="wins" detail={wonDeserved(unluckiest)} tone={luckTone(unluckiest.luck)} />
          <Sticker team={perPlayer} label="Best per player" value={perPlayer.perPlayer.toFixed(1)} detail="Points per player, season" tone="hot" />
          <Sticker team={steadiest} label="Steadiest" value={whole(steadiest.swing)} detail="Points up or down in a usual week" tone="hot" />
        </ul>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
          <FormSheet power={power} form={form} />
          <LuckSheet teams={teams} />
        </div>

        <SeasonSheet teams={teams} note={shortWeekNote(rows, teams)} />
        {categoryProfile && <StrengthsSheet profile={categoryProfile} order={teams.map(t => t.teamId)} />}
        <WeekLists analysis={result} />
      </div>
    </div>
  );
}
