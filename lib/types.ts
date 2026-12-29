export interface Streak {
  type: 'W' | 'L';
  count: number;
}

export interface StandingEntry {
  rank: number;
  /** The site's own power ranking; absent until weeks have been played. */
  powerRank?: number;
  teamId: string;
  teamName: string;
  ownerName: string;
  wins: number;
  losses: number;
  points: number;
  streak: Streak;
  moves: number;
}

export interface MatchupTeam {
  teamId: string;
  teamName: string;
  ownerName: string;
  projectedScore: number;
  actualScore: number;
  wins: number;
  losses: number;
  /** Startable games left this matchup week (name kept from the old "today" counter). */
  playersRemainingToday: number;
}

export interface Matchup {
  id: string;
  home: MatchupTeam;
  away: MatchupTeam;
  isLive: boolean;
  isFinal: boolean;
  isBattleOfWeek: boolean;
  h2h: { homeWins: number; awayWins: number };
}

export interface MatchupsData {
  week: number;
  currentWeek: number;
  totalWeeks: number;
  matchups: Matchup[];
}

export interface Player {
  id: string;
  name: string;
  team: string;
  position: 'G' | 'F' | 'C';
  // Full season per-game averages
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tpm: number;
  to: number;
  fp: number;   // FP/g from league scoring rules
  // Last 7 days per-game averages
  pts7: number;
  reb7: number;
  ast7: number;
  stl7: number;
  blk7: number;
  tpm7: number;
  to7: number;
  fp7: number;  // L7 FP/g from league scoring rules
}

export interface SeasonStats {
  teamId: string;
  teamName: string;
  ownerName: string;
  fgm: number;
  fga: number;
  ftm: number;
  fta: number;
  tpm: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  to: number;
  td: number;
  pts: number;
}

export interface CategoryStat {
  value: number;
  rank: number;
}

export interface CategoryStanding {
  teamId: string;
  teamName: string;
  ownerName: string;
  fgPct: CategoryStat;
  ftPct: CategoryStat;
  tpm: CategoryStat;
  reb: CategoryStat;
  ast: CategoryStat;
  stl: CategoryStat;
  blk: CategoryStat;
  to: CategoryStat;
  pts: CategoryStat;
}

export interface LuckTableEntry {
  teamId: string;
  teamName: string;
  ownerName: string;
  pf: number;
  pa: number;
  diff: number;
  pfPerMatch: number;
  paPerMatch: number;
  movesPerMatch: number;
}

export interface StatsData {
  matchesPlayed: number;
  seasonStats: SeasonStats[];
  categoryStandings: CategoryStanding[];
  luckTable: LuckTableEntry[];
}

// ─── Matchup Depth ────────────────────────────────────────────────────────────

export interface MatchupDepthRow {
  matchupPeriod: number;
  teamId: string;
  teamName: string;
  ownerName: string;
  dailyPlayers: number[];     // players who played each day of the matchup (length = days in week)
  totalPlayers: number;       // sum of dailyPlayers
  teamScore: number;
  opponentName: string;
  opponentScore: number;
  won: boolean | null;        // null = in progress
  scorePP: number;            // teamScore / totalPlayers
  efficiency: number;         // scorePP / totalPlayers  (= teamScore / totalPlayers²)
}

/** One NBA player's week on a league roster: every game counts, bench and IR included. */
export interface WeeklyTopPlayer {
  playerId: number;
  playerName: string;
  proTeam: string;
  /** Fantasy owner(s) who rostered him that week — more than one after a mid-week trade/drop. */
  ownerNames: string[];
  totalPoints: number;
  games: number;
  avgPoints: number;
}

/** One game a player played while his owner had him on the bench. */
export interface BenchGame {
  playerName: string;
  proTeam: string;
  ownerName: string;
  teamName: string;
  fantasyPoints: number;
  scoringPeriodId: number;
}

/** What one manager's pickups gave him in a matchup week (lib/pickups.ts). */
export interface PickupTeam {
  ownerName: string;
  teamName: string;
  /** Free-agent and waiver adds that joined the roster during the week. */
  pickups: number;
  /** Games those players played as starters. */
  games: number;
  points: number;
  /** points ÷ games; null when none played. */
  avgPoints: number | null;
  /** Percent of the team's score. */
  share: number;
}

/** One picked-up player's week as a starter for the manager who added him. */
export interface PickupPlayer {
  playerId: number;
  playerName: string;
  proTeam: string;
  ownerName: string;
  teamName: string;
  points: number;
  games: number;
}

export interface WeekPickups {
  /** Every manager, most pickup points first. */
  teams: PickupTeam[];
  /** The week's best pickup by total points; more than one only on a tie. */
  best: PickupPlayer[];
}

/** One game a starter finished with a negative score. */
export interface NegativeGame extends BenchGame {
  playerId: number;
}

export interface MatchupDepthData {
  rows: MatchupDepthRow[];
  /** Top 10 players per completed week, by total points (all games). Absent on older snapshots. */
  topPlayersByWeek?: { matchupPeriod: number; players: WeeklyTopPlayer[] }[];
  /** Biggest single games left on a bench (slot 12), top 3 per week. Absent on older snapshots. */
  benchGamesByWeek?: { matchupPeriod: number; games: BenchGame[] }[];
  /** Pickup points per week. A week is missing when ESPN didn't return all its days. */
  pickupsByWeek?: ({ matchupPeriod: number } & WeekPickups)[];
  /** Starters' games below zero, per week. Absent on older snapshots. */
  negativeGamesByWeek?: { matchupPeriod: number; games: NegativeGame[] }[];
  daysPerMatchup: number;     // usually 7
  currentMatchupPeriod: number;
  completedPeriods: number[];
}

// ─── Playoff Bracket ─────────────────────────────────────────────────────────

export interface BracketTeam {
  teamId: string;
  teamName: string;
  ownerName: string;
  score: number;
  seed: number;
  playersRemainingToday: number;
}

export interface BracketMatchup {
  id: string;
  round: number;              // 1 = first playoff round
  bracketType: 'winners' | 'consolation';
  matchupPeriodId: number;
  home: BracketTeam;
  away: BracketTeam | null;
  winner: 'home' | 'away' | null;
  isCurrentRound: boolean;
}

export interface PlayoffBracketData {
  isPlayoffs: boolean;
  currentMatchupPeriod: number;
  totalRounds: number;
  winners: BracketMatchup[];
  consolation: BracketMatchup[];
  champion: BracketTeam | null;
}

// ─── NBA Scoreboard ───────────────────────────────────────────────────────────

export interface NBATeam {
  tricode: string;
  city: string;
  name: string;
  score: number;
  wins: number;
  losses: number;
}

export interface NBAGame {
  gameId: string;
  status: 'pre' | 'live' | 'final';
  statusText: string;
  period: number;
  gameTimeUTC: string;
  homeTeam: NBATeam;
  awayTeam: NBATeam;
}

// ─── NBA Live Page ────────────────────────────────────────────────────────────

export interface NBAConferenceStanding {
  rank: number;
  teamTricode: string;
  teamCity: string;
  teamName: string;
  wins: number;
  losses: number;
  pct: number;
  gb: string;
  homeRecord: string;
  awayRecord: string;
  l10: string;
  streak: string;
  clinched: string;
}

export interface NBAStatLeader {
  rank: number;
  playerId: number;
  playerName: string;
  team: string;
  gp: number;
  value: number;
}

export interface NBAStatLeadersData {
  pts: NBAStatLeader[];
  reb: NBAStatLeader[];
  ast: NBAStatLeader[];
  stl: NBAStatLeader[];
  blk: NBAStatLeader[];
  tpm: NBAStatLeader[];
}

export interface CategoryPercentiles {
  ownerName: string;
  fgPct: number;
  ftPct: number;
  tpm: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  to: number;
  pts: number;
  seasonsCount: number;
}

// ─── History ─────────────────────────────────────────────────────────────────

export interface HistoricalTeam {
  rank: number;
  teamName: string;
  ownerName: string;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
}

export interface HistoricalSeason {
  year: number;
  seasonLabel: string; // e.g. "2024-25"
  champion: HistoricalTeam | null;
  runnerUp: HistoricalTeam | null;
  lastPlace: HistoricalTeam | null;
  finalStandings: HistoricalTeam[];
  mvpPlayer: string;
  notes: string;
}

export interface SeasonOverride {
  year: number;
  mvpPlayer: string;
  notes: string;
}

// ─── Records ──────────────────────────────────────────────────────────────────

export interface Superlative {
  emoji: string;
  label: string;
  value: string;
  teamName: string;
  ownerName: string;
  context: string; // e.g. "Week 14 · 2024-25"
}

export interface H2HRecord {
  wins: number;
  losses: number;
}

export interface OwnerCareer {
  ownerName: string;
  championships: number;
  totalWins: number;
  totalLosses: number;
  winPct: number;
  avgWeeklyScore: number;
  seasonsPlayed: number;
  bestSeasonRecord: string; // e.g. "14-7"
}

/** One finished game from any season (ghost teams removed). */
export interface HistoryMatchup {
  year: number;
  seasonLabel: string;
  week: number;
  isPlayoff: boolean;
  home: { ownerName: string; score: number };
  away: { ownerName: string; score: number };
  winner: 'home' | 'away';
}

export interface RecordsData {
  superlatives: Superlative[];
  h2hMap: Record<string, Record<string, H2HRecord>>;
  ownerNames: string[]; // stable sorted list for matrix axes
  hallOfFame: OwnerCareer[];
  /** Every finished game, oldest first. Absent on older snapshots. */
  matchups?: HistoryMatchup[];
}

// ─── Draft Board ──────────────────────────────────────────────────────────────

export type DraftGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F' | 'INJ' | '?';

export interface DraftPick {
  overallPick: number;   // 1-based
  round: number;
  roundPick: number;     // pick position within the round
  draftSlot: number;     // column index (team's original draft slot)
  teamId: number;
  ownerName: string;
  playerId: number;
  playerName: string;
  position: string;      // PG / SG / SF / PF / C / G / F
  proTeam: string;
  fp: number;            // season fantasy points (ESPN appliedTotal)
  gp: number;            // games played
  projFp: number;        // ESPN preseason projected fantasy points
  projGp: number;        // ESPN preseason projected games
  projRank: number | null;   // rank by ESPN projection among ALL players (null = no projection)
  actualRank: number | null; // rank among ALL players; did not play counts as poolSize + 1 (null = no data)
  didNotPlay: boolean;
  decision: number | null;   // overallPick - projRank  (positive = got a bargain, negative = reached)
  result: number | null;     // overallPick - actualRank (positive = paid off, negative = bust)
  decisionGrade: DraftGrade; // grade of `decision`
  grade: DraftGrade;         // grade of `result`
}

export interface DraftTeamSlot {
  teamId: number;
  ownerName: string;
  teamName: string;
  draftSlot: number;     // 1 = first overall pick
}

export interface DraftBoardData {
  year: number;
  seasonLabel: string;
  teams: DraftTeamSlot[]; // sorted by draftSlot asc
  picks: DraftPick[];
  rounds: number;
  hasStats: boolean;        // false before the season starts (no actual results yet)
  hasProjections: boolean;  // false if ESPN projections could not be loaded
  inProgress: boolean;      // season started but not finished
  gamesPlayed: number;      // "through N games" — most games played by any top player so far
  rankBasis: 'total' | 'perGame'; // always 'total' now; 'perGame' kept for old data
  poolSize: number;         // number of players ranked (ranks beyond this show as "outside")
}

// ─── Transactions ─────────────────────────────────────────────────────────────

export interface TransactionPlayer {
  playerId: number;
  playerName: string;
  proTeam: string;
  position: string;
  addCount: number;
  /** Who picked him up, most often first. Missing in old snapshots. */
  pickedBy?: { ownerName: string; count: number }[];
  /** Whose roster he is on now; null = free agent. */
  nowWith?: string | null;
}

export interface FantasyTeamActivity {
  teamId: string;
  teamName: string;
  ownerName: string;
  topPlayer: string;
  topPlayerProTeam: string;
  topPlayerCount: number;
  totalAdds: number;
  topPlayerId?: number;
  /** Other players picked up just as often. */
  topPlayerTies?: string[];
}

export interface TradedPlayer {
  playerId: number;
  playerName: string;
  proTeam: string;
  position: string;
  /** Points before vs since the trade (lib/trade-tracker.ts). Missing in old snapshots. */
  tracker?: import('./trade-tracker').TradedPlayerTracker;
}

export interface TradeTeam {
  teamId: number;
  teamName: string;
  ownerName: string;
}

export interface TradeEvent {
  tradeId: string;
  date: number; // ms timestamp
  /** Scoring period (day) the trade went through; games after it count as "since trade". */
  tradePeriod?: number;
  teamA: TradeTeam;
  teamB: TradeTeam;
  teamAReceived: TradedPlayer[];
  teamBReceived: TradedPlayer[];
  /** Players each side dropped to make room. Missing in old snapshots. */
  teamADropped?: string[];
  teamBDropped?: string[];
}

export interface TransactionsData {
  topAddedPlayers: TransactionPlayer[];
  addsByNbaTeam: { team: string; count: number }[];
  byFantasyTeam: FantasyTeamActivity[];
  totalAdds: number;
  trades: TradeEvent[];
  /** ESPN's day when this was read; missing in old snapshots. */
  asOfPeriod?: number;
}

// ─── NBA Playoff Betting ──────────────────────────────────────────────────────

export interface PlayoffFine { ownerName: string; points: number; reason: string; }

export interface PlayoffPlayInBet { gameId: string; pick: string; }
export interface PlayoffSeriesBet { seriesId: string; pick: string; score: '4-0' | '4-1' | '4-2' | '4-3'; }
export interface PlayoffBonusBets { westChampion: string; eastChampion: string; nbaChampion: string; }
export interface OwnerPlayoffBets {
  ownerName: string;
  bonusBets: PlayoffBonusBets;
  playIn: PlayoffPlayInBet[];
  series: PlayoffSeriesBet[];
}

export interface PlayInResult  { gameId: string; conference: 'east' | 'west'; label: string; teams: [string, string]; winner: string | null; }
export interface SeriesResult  { seriesId: string; round: 1 | 2 | 3 | 4; conference: 'east' | 'west' | 'finals'; label: string; teams: [string, string]; winner: string | null; score: string | null; }
export interface PlayoffResults { playIn: PlayInResult[]; series: SeriesResult[]; }

export type SeriesScoreStatus = 'pending' | 'correct' | 'exact' | 'wrong43' | 'wrong';

export interface SeriesScoreDetail {
  seriesId: string;
  earned: number;
  status: SeriesScoreStatus;
}

export interface OwnerScoreResult {
  total: number;
  bySection: { playIn: number; rounds: [number, number, number, number]; bonus: number };
  detail: SeriesScoreDetail[];
}

// ─── Rules ────────────────────────────────────────────────────────────────────

export interface RulesSection {
  title: string;
  rules: string[];
}

export interface RulesData {
  lastUpdated: string;
  sections: RulesSection[];
}
