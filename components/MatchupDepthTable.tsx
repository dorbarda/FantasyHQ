import type { MatchupDepthData, MatchupDepthRow } from '@/lib/types';
import Portrait from './Portrait';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const HEAT = ['', 'bg-heat-1', 'bg-heat-2', 'bg-heat-3', 'bg-heat-4'];

/** Hotter = higher than the other teams in the same week. */
function heat(value: number, all: number[]): string {
  const min = Math.min(...all), max = Math.max(...all);
  if (value <= 0 || max === min) return '';
  return HEAT[Math.round(((value - min) / (max - min)) * 4)];
}

function Result({ won }: { won: boolean | null }) {
  if (won === null) return <span className="text-secondary text-[11px]">—</span>;
  return (
    <span className={`inline-block w-5 rounded text-center text-[11px] font-extrabold leading-5 ${
      won ? 'bg-panel text-white' : 'border border-foreground text-foreground'
    }`}>
      {won ? 'W' : 'L'}
    </span>
  );
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** A normal week reads Mon–Sun; longer matchups fall back to D1, D2, … */
const dayLabels = (n: number) => (n === 7 ? DAY_NAMES : Array.from({ length: n }, (_, i) => `D${i + 1}`));
/** Weeks shown open; older ones fold. */
const OPEN_WEEKS = 2;

function Week({ period, rows, days, open }: { period: number; rows: MatchupDepthRow[]; days: number; open: boolean }) {
  const labels = dayLabels(days);
  const dayValues = labels.map((_, i) => rows.map(r => r.dailyPlayers[i] ?? 0));
  const totals = rows.map(r => r.totalPlayers);
  const perPlayer = rows.map(r => r.scorePP);
  const eff = rows.map(r => r.efficiency);
  const phoneCols = { gridTemplateColumns: `repeat(${days}, minmax(0, 1fr)) 1.5fr 1.6fr 1.6fr` };

  const day = (r: MatchupDepthRow, i: number) => {
    const v = r.dailyPlayers[i] ?? 0;
    return { v: v > 0 ? v : '–', cls: heat(v, dayValues[i]) };
  };

  return (
    <details className="sheet group" open={open}>
      <summary className="sheet-head cursor-pointer list-none">
        <span>Week {period}</span>
        <span className="text-[12px] font-normal group-open:hidden underline">Open</span>
        <span className="hidden text-[12px] font-normal group-open:inline">Colours compare teams in this week</span>
      </summary>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-[13px] tabular-nums text-foreground">
          <thead>
            <tr className="bg-surface-secondary text-[11px] font-semibold text-secondary">
              <th className="px-3 py-2 text-left">Team</th>
              {labels.map(d => <th key={d} className="w-9 py-2 text-center">{d}</th>)}
              <th className="px-2 py-2 text-center">Total</th>
              <th className="px-2 py-2 text-right">Score</th>
              <th className="px-3 py-2 text-left">Opponent</th>
              <th className="px-2 py-2 text-right">Opp. score</th>
              <th className="px-2 py-2 text-center">Result</th>
              <th className="px-2 py-2 text-center">Per player</th>
              <th className="px-2 py-2 text-center">Efficiency</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.teamId} className="border-t border-border">
                <td className="px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <Portrait teamName={r.teamName} ownerName={r.ownerName} size={30} />
                    <div>
                      <p className="font-bold leading-tight whitespace-nowrap">{r.ownerName}</p>
                      <p className="text-[11px] text-secondary whitespace-nowrap">{r.teamName}</p>
                    </div>
                  </div>
                </td>
                {labels.map((d, i) => (
                  <td key={d} className={`text-center font-semibold ${day(r, i).cls}`}>{day(r, i).v}</td>
                ))}
                <td className={`text-center font-extrabold ${heat(r.totalPlayers, totals)}`}>{r.totalPlayers || '–'}</td>
                <td className={`px-2 text-right ${r.won ? 'font-extrabold' : ''}`}>{r.teamScore.toLocaleString('en-US')}</td>
                <td className="px-3 whitespace-nowrap">{r.opponentName}</td>
                <td className="px-2 text-right">{r.opponentScore.toLocaleString('en-US')}</td>
                <td className="px-2 text-center"><Result won={r.won} /></td>
                <td className={`px-2 text-center font-bold ${heat(r.scorePP, perPlayer)}`}>{r.scorePP > 0 ? r.scorePP.toFixed(1) : '–'}</td>
                <td className={`px-2 text-center font-bold ${heat(r.efficiency, eff)}`}>{r.efficiency > 0 ? r.efficiency.toFixed(2) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone: two lines a team, so every day fits without scrolling sideways. */}
      <div className="md:hidden tabular-nums text-foreground">
        <div className="grid gap-0.5 bg-surface-secondary px-2 py-1.5 text-center text-[10px] font-semibold text-secondary" style={phoneCols}>
          {labels.map(d => <span key={d}>{d.length === 3 ? d.slice(0, 2) : d}</span>)}
          <span>Total</span><span>Per pl.</span><span>Eff.</span>
        </div>
        {rows.map(r => (
          <div key={r.teamId} className="border-t border-border px-2 py-2">
            <div className="flex items-center gap-2">
              <Portrait teamName={r.teamName} ownerName={r.ownerName} size={30} />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold leading-tight">{r.ownerName}</p>
                <p className="text-[11px] text-secondary truncate">{r.teamName}</p>
              </div>
              <div className="text-right">
                <p className="flex items-center justify-end gap-1.5 text-[15px] font-extrabold leading-tight">
                  <Result won={r.won} />{r.teamScore.toLocaleString('en-US')}
                </p>
                <p className="text-[11px] text-secondary">{r.opponentName.split(' ')[0]} {r.opponentScore.toLocaleString('en-US')}</p>
              </div>
            </div>
            <div className="mt-1.5 grid gap-0.5 text-center text-[12px] font-bold leading-6" style={phoneCols}>
              {labels.map((d, i) => <span key={d} className={`rounded-sm ${day(r, i).cls}`}>{day(r, i).v}</span>)}
              <span className={`rounded-sm ${heat(r.totalPlayers, totals)}`}>{r.totalPlayers || '–'}</span>
              <span className={`rounded-sm ${heat(r.scorePP, perPlayer)}`}>{r.scorePP > 0 ? r.scorePP.toFixed(1) : '–'}</span>
              <span className={`rounded-sm ${heat(r.efficiency, eff)}`}>{r.efficiency > 0 ? r.efficiency.toFixed(2) : '–'}</span>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

// ─── Table ────────────────────────────────────────────────────────────────────

export default function MatchupDepthTable({ data }: { data: MatchupDepthData }) {
  const { rows, daysPerMatchup, completedPeriods } = data;

  if (rows.length === 0) {
    return (
      <div className="sheet px-6 py-10 text-center">
        <p className="text-[15px] font-semibold text-foreground">No completed matchups yet</p>
        <p className="text-[13px] text-muted mt-1">Data will appear once week 1 is complete.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-on-page">
        <span className="flex items-center gap-1.5">
          Low
          <span className="flex gap-px">{['bg-surface', ...HEAT.slice(1)].map(c => <i key={c} className={`w-4 h-3 ${c}`} />)}</span>
          High, against the other teams that week
        </span>
        <span>Per player = team score ÷ players played. Efficiency = per player ÷ players played.</span>
        {rows.some(r => r.totalPlayers === 0) && <span>– = no daily roster data (team totals still shown)</span>}
      </div>
      {[...completedPeriods].reverse().map((period, i) => (
        <Week
          key={period}
          period={period}
          rows={rows.filter(r => r.matchupPeriod === period)}
          days={daysPerMatchup}
          open={i < OPEN_WEEKS}
        />
      ))}
    </div>
  );
}
