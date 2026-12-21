import type { PowerRankings } from '@/lib/power-rankings';
import { Sheet, Who } from './shared';

const span = (weeks: number[]) => (weeks.length > 1 ? `${weeks[0]}–${weeks[weeks.length - 1]}` : `${weeks[0]}`);

/** All lines share one scale, so their heights can be compared. */
function Line({ values, recent, min, max }: { values: number[]; recent: number; min: number; max: number }) {
  if (values.length < 2) return <span />;
  const w = 92, h = 34;
  const x = (i: number) => 4 + (i * (w - 8)) / (values.length - 1);
  const y = (v: number) => h - 4 - ((v - min) / (max - min || 1)) * (h - 8);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const from = Math.max(0, values.length - recent);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Points per player by week: ${values.map(v => v.toFixed(1)).join(', ')}`}>
      <rect x={x(Math.max(0, from - 0.5))} y="0" width={w - x(Math.max(0, from - 0.5))} height={h} rx="3" fill="var(--surface-secondary)" />
      <polyline points={points.slice(0, from + 1).join(' ')} fill="none" stroke="var(--border-strong)" strokeWidth="2" strokeLinejoin="round" />
      <polyline points={points.slice(from).join(' ')} fill="none" stroke="var(--foreground)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="3.5" fill="var(--foreground)" />
    </svg>
  );
}

function Moved({ places }: { places: number | null }) {
  if (places === null) return null;
  if (places === 0) return <span className="text-[13px] text-foreground-muted">=</span>;
  return (
    <span className="flex items-center gap-1 text-[13px] font-medium" aria-label={`${places > 0 ? 'up' : 'down'} ${Math.abs(places)}`}>
      <span aria-hidden className={places > 0 ? 'text-positive-strong' : 'text-negative'}>{places > 0 ? '▲' : '▼'}</span>
      {Math.abs(places)}
    </span>
  );
}

export default function FormSheet({ power, form }: { power: PowerRankings; form: Map<string, number[]> }) {
  const { entries, recentWeeks, priorWeeks } = power;
  const all = entries.flatMap(e => form.get(e.teamId) ?? []);
  const min = Math.min(...all), max = Math.max(...all);
  const cols = 'grid grid-cols-[52px_minmax(0,1fr)_48px_48px] sm:grid-cols-[52px_minmax(0,1fr)_92px_48px_48px] items-center gap-x-2 px-3 sm:px-3.5';
  return (
    <Sheet
      id="hot"
      title="Who is hot right now"
      say={priorWeeks.length
        ? `Points per player in the last ${recentWeeks.length} weeks (${span(recentWeeks)}), next to the ${priorWeeks.length === 1 ? 'week' : `${priorWeeks.length} weeks`} before (${span(priorWeeks)}).`
        : `Points per player in weeks ${span(recentWeeks)}.`}
      foot={priorWeeks.length
        ? <>The arrow shows places moved since weeks {span(priorWeeks)}.<span className="hidden sm:inline"> In the line, the shaded part is the latest weeks. All lines use the same scale.</span></>
        : undefined}
    >
      <div className={`${cols} h-9 bg-surface-secondary text-[13px] font-semibold text-foreground-strong`}>
        <span>Rank</span><span>Team</span><span className="hidden sm:block">By week</span><span className="text-right">Before</span><span className="text-right">Now</span>
      </div>
      {entries.map(e => (
        <div key={e.teamId} className={`${cols} min-h-[54px] border-t border-border py-1.5 tabular-nums`}>
          <span className="flex items-center gap-2"><b className="min-w-[17px] text-[15px] font-bold">{e.rank}</b><Moved places={e.rankMove} /></span>
          <Who teamName={e.teamName} ownerName={e.ownerName} />
          <span className="hidden sm:block"><Line values={form.get(e.teamId) ?? []} recent={recentWeeks.length} min={min} max={max} /></span>
          <span className="text-right text-[15px] text-foreground-tertiary">{e.priorScorePP?.toFixed(1) ?? '–'}</span>
          <span className="text-right text-[17px] font-bold">{e.recentScorePP.toFixed(1)}</span>
        </div>
      ))}
    </Sheet>
  );
}
