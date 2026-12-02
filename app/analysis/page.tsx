import { hasEspnCredentials, getMatchupDepth, getStatsData } from '@/lib/espn';
import { readSnapshot } from '@/lib/snapshots';
import { CURRENT_SEASON_DISPLAY } from '@/lib/season';
import type { MatchupDepthRow, MatchupDepthData } from '@/lib/types';
import { StatsData } from '@/lib/types';
import statsJson from '@/data/stats.json';
import AnalysisTable, { type TeamAnalytics } from '@/components/AnalysisTable';
import WeeklyHighlights, { type WeeklyScoreEntry } from '@/components/WeeklyHighlights';
import EfficiencyScatterChart, { type ScatterPoint } from '@/components/EfficiencyScatterChart';
import LuckDeltaChart, { type LuckDeltaEntry } from '@/components/LuckDeltaChart';
import PfPaTable, { type PfPaEntry } from '@/components/PfPaTable';
import CategoryProfileRadar from '@/components/CategoryProfileRadar';
import { computeCategoryProfile } from '@/lib/category-profile';
import PowerRankingsTable from '@/components/PowerRankingsTable';
import { computePowerRankings, type PowerRankings } from '@/lib/power-rankings';

export const revalidate = 1800;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function avg(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = avg(arr);
  return Math.sqrt(arr.reduce((sum, v) => sum + (v - m) ** 2, 0) / arr.length);
}

// ─── Computation ──────────────────────────────────────────────────────────────

function computeAnalytics(rows: MatchupDepthRow[]): {
  teams: TeamAnalytics[];
  topScores: WeeklyScoreEntry[];
  bottomScores: WeeklyScoreEntry[];
  biggestBlowouts: WeeklyScoreEntry[];
  leagueSummary: { totalWeeks: number; avgLeagueScore: number; highScore: number; lowScore: number };
  powerRankings: PowerRankings;
  scatterPoints: ScatterPoint[];
  luckEntries: LuckDeltaEntry[];
  pfPaEntries: PfPaEntry[];
} | null {
  const completedRows = rows.filter(r => r.won !== null);
  // Week 1 still in progress — nothing to analyze yet.
  if (completedRows.length === 0) return null;

  // Group by team
  const byTeam: Record<string, MatchupDepthRow[]> = {};
  for (const row of completedRows) {
    if (!byTeam[row.teamId]) byTeam[row.teamId] = [];
    byTeam[row.teamId].push(row);
  }

  // Group by week (all teams' rows per week) for expected-wins computation
  const byWeek: Record<number, MatchupDepthRow[]> = {};
  for (const row of completedRows) {
    if (!byWeek[row.matchupPeriod]) byWeek[row.matchupPeriod] = [];
    byWeek[row.matchupPeriod].push(row);
  }

  // Expected wins per team: for each week, fraction of opponents you'd beat
  const expectedWinsThrough = (lastWeek: number): Record<string, number> => {
    const map: Record<string, number> = {};
    for (const [week, weekRows] of Object.entries(byWeek)) {
      if (Number(week) > lastWeek) continue;
      const n = weekRows.length;
      for (const row of weekRows) {
        const beaten = weekRows.filter((r: MatchupDepthRow) => r.teamId !== row.teamId && r.teamScore < row.teamScore).length;
        const ew = n > 1 ? beaten / (n - 1) : 0;
        map[row.teamId] = (map[row.teamId] ?? 0) + ew;
      }
    }
    return map;
  };
  const latestWeek = Math.max(...Object.keys(byWeek).map(Number));
  const expectedWinsMap = expectedWinsThrough(latestWeek);
  // Luck as it stood a week ago (all weeks before the latest one) — for the ▲▼ change.
  const prevWeek = latestWeek - 1;
  const hasPrev = Object.keys(byWeek).some(w => Number(w) <= prevWeek);
  const prevExpectedWinsMap = hasPrev ? expectedWinsThrough(prevWeek) : null;

  // Build per-team analytics
  const teams: TeamAnalytics[] = [];
  for (const [teamId, tRows] of Object.entries(byTeam)) {
    const scores = tRows.map((r: MatchupDepthRow) => r.teamScore);
    const spps = tRows.map((r: MatchupDepthRow) => r.scorePP).filter((v: number) => v > 0 && isFinite(v));
    // avgPlayers per day = totalPlayers / days in that week, avg across weeks
    const playersPerDay = tRows.map((r: MatchupDepthRow) => {
      const days = r.dailyPlayers.length || 1;
      return r.totalPlayers / days;
    });

    const wins = tRows.filter((r: MatchupDepthRow) => r.won === true).length;
    const losses = tRows.filter((r: MatchupDepthRow) => r.won === false).length;

    const bestRow = tRows.reduce((b: MatchupDepthRow, r: MatchupDepthRow) => r.teamScore > b.teamScore ? r : b, tRows[0]);
    const worstRow = tRows.reduce((w: MatchupDepthRow, r: MatchupDepthRow) => r.teamScore < w.teamScore ? r : w, tRows[0]);

    const expectedWins = expectedWinsMap[teamId] ?? 0;

    teams.push({
      teamId,
      teamName: tRows[0].teamName,
      ownerName: tRows[0].ownerName,
      wins,
      losses,
      avgScore: avg(scores),
      scoreStdDev: stdDev(scores),
      bestWeekScore: bestRow.teamScore,
      bestWeekPeriod: bestRow.matchupPeriod,
      worstWeekScore: worstRow.teamScore,
      worstWeekPeriod: worstRow.matchupPeriod,
      avgPlayers: avg(playersPerDay),
      avgScorePP: avg(spps),
      expectedWins,
      luckDelta: wins - expectedWins,
    });
  }

  // Default sort by avg score desc
  teams.sort((a, b) => b.avgScore - a.avgScore);

  // Weekly highlights — all completed rows as WeeklyScoreEntry
  const allEntries: WeeklyScoreEntry[] = completedRows.map(r => ({
    ownerName: r.ownerName,
    teamName: r.teamName,
    week: r.matchupPeriod,
    score: r.teamScore,
    opponentName: r.opponentName,
    opponentScore: r.opponentScore,
    won: r.won,
    margin: r.teamScore - r.opponentScore,
  }));

  const topScores = [...allEntries].sort((a, b) => b.score - a.score).slice(0, 5);
  const bottomScores = [...allEntries].sort((a, b) => a.score - b.score).slice(0, 5);
  const biggestBlowouts = [...allEntries]
    .filter(e => e.won === true)
    .sort((a, b) => b.margin - a.margin)
    .slice(0, 5);

  const allScores = completedRows.map(r => r.teamScore);

  // Chart data
  const scatterPoints: ScatterPoint[] = teams.map(t => ({
    ownerName: t.ownerName,
    avgScore: t.avgScore,
    avgScorePP: t.avgScorePP,
    wins: t.wins,
  }));

  const luckEntries: LuckDeltaEntry[] = teams.map(t => {
    let change: number | null = null;
    if (prevExpectedWinsMap) {
      const prevWins = byTeam[t.teamId].filter(r => r.won === true && r.matchupPeriod <= prevWeek).length;
      const prevLuck = prevWins - (prevExpectedWinsMap[t.teamId] ?? 0);
      change = t.luckDelta - prevLuck;
    }
    return {
      ownerName: t.ownerName,
      luckDelta: t.luckDelta,
      wins: t.wins,
      expectedWins: t.expectedWins,
      change,
    };
  });

  const pfPaEntries: PfPaEntry[] = teams.map(t => ({
    ownerName: t.ownerName,
    pointsFor: byTeam[t.teamId].reduce((s, r) => s + r.teamScore, 0),
    pointsAgainst: byTeam[t.teamId].reduce((s, r) => s + r.opponentScore, 0),
  }));

  return {
    pfPaEntries,
    teams,
    topScores,
    bottomScores,
    biggestBlowouts,
    leagueSummary: {
      totalWeeks: Object.keys(byWeek).length,
      avgLeagueScore: avg(allScores),
      highScore: Math.max(...allScores),
      lowScore: Math.min(...allScores),
    },
    powerRankings: computePowerRankings(rows),
    scatterPoints,
    luckEntries,
  };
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
  let result: ReturnType<typeof computeAnalytics> | null = null;
  let statsData: StatsData = statsSnap ? statsSnap.data : (statsJson as StatsData);

  if (depthSnap && depthSnap.data.rows.length > 0) {
    result = computeAnalytics(depthSnap.data.rows);
  }

  if ((!result || !statsSnap) && hasEspnCredentials()) {
    const [depthData, fetchedStats] = await Promise.allSettled([
      result ? null : getMatchupDepth(),
      statsSnap ? null : getStatsData(),
    ]);
    if (depthData.status === 'fulfilled' && depthData.value && depthData.value.rows.length > 0) {
      result = computeAnalytics(depthData.value.rows);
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

  const categoryProfileSection = categoryProfile && (
    <section className="bg-surface-secondary border border-border rounded-xl px-4 py-4 mt-4 mb-6">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-1">
        Categories
      </p>
      <p className="text-[11px] text-secondary mb-4">
        FG%, FT%, REB, AST, STOCKS, PTS and TO — 100 = league leader
      </p>
      <CategoryProfileRadar profile={categoryProfile} />
    </section>
  );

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
        {categoryProfileSection}
      </div>
    );
  }

  const { teams, topScores, bottomScores, biggestBlowouts, leagueSummary, powerRankings, scatterPoints, luckEntries, pfPaEntries } = result;

  // Insight cards
  const mostPlayers = [...teams].sort((a, b) => b.avgPlayers - a.avgPlayers)[0];
  const mostConsistent = [...teams].sort((a, b) => a.scoreStdDev - b.scoreStdDev)[0];
  const luckiest = [...teams].sort((a, b) => b.luckDelta - a.luckDelta)[0];
  const mostEfficient = [...teams].sort((a, b) => b.avgScorePP - a.avgScorePP)[0];

  return (
    <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="mb-5">
        <h1 className="type-page-title text-foreground">Analysis</h1>
        <p className="type-page-subtitle mt-1">
          {leagueSummary.totalWeeks} week{leagueSummary.totalWeeks !== 1 ? 's' : ''} · avg {leagueSummary.avgLeagueScore.toFixed(1)} pts/team · season high {leagueSummary.highScore.toFixed(1)}
        </p>
      </div>

      {/* Insight cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Most Consistent', value: mostConsistent.ownerName, sub: `±${mostConsistent.scoreStdDev.toFixed(1)} std dev`, color: 'var(--positive-bright)' },
          { label: 'Most Efficient', value: mostEfficient.ownerName, sub: `${mostEfficient.avgScorePP.toFixed(1)} pts/player`, color: 'var(--accent)' },
          { label: 'Most Starters', value: mostPlayers.ownerName, sub: `${mostPlayers.avgPlayers.toFixed(2)} players/day`, color: 'var(--foreground-muted)' },
          { label: 'Luckiest', value: luckiest.ownerName, sub: `+${luckiest.luckDelta.toFixed(1)} luck delta`, color: luckiest.luckDelta >= 0 ? '#34D399' : '#F87171' },
        ].map(card => (
          <div key={card.label} className="bg-surface-secondary border border-border rounded-xl px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest mb-1" style={{ color: card.color }}>
              {card.label}
            </p>
            <p className="text-[15px] font-bold text-foreground leading-tight">{card.value}</p>
            <p className="text-[11px] text-secondary mt-0.5">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Power rankings — last 3 weeks */}
        <section className="bg-surface-secondary border border-border rounded-xl px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-1">
            Power Rankings — Last 3 Weeks
          </p>
          <p className="text-[11px] text-secondary mb-4">
            Who is hot right now — points per player started, and the change from the 3 weeks before
          </p>
          <PowerRankingsTable data={powerRankings} />
        </section>

        {/* Luck delta */}
        <section className="bg-surface-secondary border border-border rounded-xl px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-1">
            Luck Delta
          </p>
          <p className="text-[11px] text-secondary mb-4">
            Actual wins minus expected wins — positive means you&apos;ve been lucky · ▲▼ = change from last week
          </p>
          <LuckDeltaChart entries={luckEntries} />
          <PfPaTable entries={pfPaEntries} />
        </section>
      </div>

      {/* Efficiency scatter */}
      <section className="bg-surface-secondary border border-border rounded-xl px-4 py-4 mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-1">
          Score vs Efficiency
        </p>
        <p className="text-[11px] text-secondary mb-4">
          X = avg score · Y = pts per player · Bubble size = wins &mdash; top-right is high-volume &amp; efficient
        </p>
        <EfficiencyScatterChart points={scatterPoints} />
      </section>

      <div className="border-b border-border mb-6" />

      {/* Team rankings table */}
      <section className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-3">
          Team Rankings · Click any column header to sort
        </p>
        <AnalysisTable teams={teams} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {[
            ['Std Dev', 'Score volatility week to week — lower means more consistent'],
            ['Avg PPD', 'Average players started per day of the week'],
            ['Score/PP', 'Average score per player started — quality over quantity'],
            ['Luck', 'Actual wins minus expected wins (if you played every team each week)'],
          ].map(([term, def]) => (
            <p key={term} className="text-[11px] text-secondary">
              <span className="text-muted font-medium">{term}:</span> {def}
            </p>
          ))}
        </div>
      </section>

      <div className="border-b border-border mb-6" />

      {/* Weekly highlights */}
      <section className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-3">
          Weekly Highlights
        </p>
        <WeeklyHighlights
          topScores={topScores}
          bottomScores={bottomScores}
          biggestBlowouts={biggestBlowouts}
        />
      </section>

      <div className="border-b border-border mb-6" />

      {/* Categories radar + leaders */}
      {categoryProfileSection}

    </div>
  );
}
