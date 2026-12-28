import type { TeamAnalysis } from '@/lib/analysis';
import { Sheet, Who, signed } from './shared';
import type { Tone } from '../Portrait';

export const luckTone = (luck: number): Tone => (luck >= 0.05 ? 'hot' : luck <= -0.05 ? 'cold' : 'neutral');

/** The number next to the bar is the bar's own value: luck now. */
function Bar({ luck, scale }: { luck: number; scale: number }) {
  const width = (Math.abs(luck) / scale) * 50;
  const zero = Math.abs(luck) < 0.05;
  return (
    <span className="relative block h-[26px]">
      <span className="absolute -top-1.5 -bottom-1.5 left-1/2 w-[1.5px] bg-foreground-muted" />
      {!zero && (
        <span
          className={`absolute top-[3px] h-5 ${luck > 0 ? 'left-1/2 rounded-r bg-hot' : 'right-1/2 rounded-l bg-cold'}`}
          style={{ width: `${width}%` }}
        />
      )}
      <b
        className="absolute top-0.5 text-[16px] font-bold leading-[22px]"
        style={luck < 0 && !zero ? { right: `calc(50% + ${width}% + 7px)` } : { left: `calc(50% + ${zero ? 0 : width}% + 7px)` }}
      >
        {signed(luck)}
      </b>
    </span>
  );
}

/** Luck now minus luck a week ago: green up, red down, gray when it shows 0.0. */
function Change({ team }: { team: TeamAnalysis }) {
  if (team.lastWeekLuck === null) return <span className="text-muted">–</span>;
  const text = signed(team.luck - team.lastWeekLuck);
  const color = text === '0.0' ? 'text-muted' : text.startsWith('+') ? 'text-positive-strong' : 'text-negative';
  return <b className={`font-semibold ${color}`}>{text}</b>;
}

export default function LuckSheet({ teams }: { teams: TeamAnalysis[] }) {
  const sorted = [...teams].sort((a, b) => b.luck - a.luck);
  const scale = Math.max(1, ...teams.map(t => Math.abs(t.luck))) * 2.1;
  const cols = 'grid grid-cols-[minmax(0,1fr)_40px_70px_minmax(96px,0.9fr)_84px] items-center gap-x-2 px-3.5';
  return (
    <Sheet
      id="luck"
      title="Who has been lucky"
      say={`Wins you got, minus wins you deserved. Deserved = if you had played all ${teams.length - 1} others every week.`}
      foot="Mustard = more wins than deserved. Teal = fewer. Change: green = luckier than a week ago, red = less lucky."
    >
      {/* Desktop and tablet */}
      <div className="hidden sm:block tabular-nums">
        <div className={`${cols} h-9 bg-surface-secondary text-[13px] font-semibold leading-tight text-foreground-strong`}>
          <span>Team</span><span className="text-right">Won</span><span className="text-right">Deserved</span>
          <span className="text-center">Luck now, in wins</span><span className="text-right">Change from week ago</span>
        </div>
        {sorted.map(t => (
          <div key={t.teamId} className={`${cols} min-h-[54px] border-t border-border py-1.5 text-[15px]`}>
            <Who teamName={t.teamName} ownerName={t.ownerName} tone={luckTone(t.luck)} />
            <span className="text-right">{t.wins}</span>
            <span className="text-right">{t.expectedWins.toFixed(1)}</span>
            <Bar luck={t.luck} scale={scale} />
            <span className="text-right"><Change team={t} /></span>
          </div>
        ))}
      </div>
      {/* Phone */}
      <div className="sm:hidden tabular-nums">
        {sorted.map(t => (
          <div key={t.teamId} className="border-t border-border px-3 py-2.5">
            <div className="grid grid-cols-[minmax(0,1fr)_128px] items-center gap-2">
              <Who teamName={t.teamName} ownerName={t.ownerName} tone={luckTone(t.luck)} />
              <Bar luck={t.luck} scale={scale} />
            </div>
            <p className="mt-1.5 flex justify-between gap-2 text-[14px] text-foreground-secondary">
              <span>Won <b>{t.wins}</b>, deserved <b>{t.expectedWins.toFixed(1)}</b></span>
              <span className="whitespace-nowrap">Week change <Change team={t} /></span>
            </p>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
