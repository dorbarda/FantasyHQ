import type { Analysis, WeekScore } from '@/lib/analysis';
import { whole } from './shared';
import Portrait from '../Portrait';

function List({ rows, value, detail, tone }: {
  rows: WeekScore[]; value: (e: WeekScore) => string; detail: (e: WeekScore) => string; tone: (e: WeekScore) => 'hot' | 'cold';
}) {
  return (
    <ol>
      {rows.map((e, i) => (
        <li key={i} className="flex min-h-[54px] items-center gap-2.5 border-t border-border px-3 py-2">
          <Portrait teamName={e.teamName} ownerName={e.ownerName} tone={tone(e)} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-tight">{e.ownerName}</span>
            <span className="block text-[13px] leading-snug text-foreground-tertiary">{detail(e)}</span>
          </span>
          <b className="text-[17px] font-bold tabular-nums">{value(e)}</b>
        </li>
      ))}
    </ol>
  );
}

export default function WeekLists({ analysis }: { analysis: Analysis }) {
  const versus = (e: WeekScore) => `Week ${e.week}, ${e.score === e.opponentScore ? 'tied' : e.won ? 'beat' : 'lost to'} ${e.opponentName} (${whole(e.opponentScore)})`;
  const tone = (e: WeekScore) => (e.won ? 'hot' as const : 'cold' as const);
  const lists = [
    { title: 'Highest scores', rows: analysis.highest, value: (e: WeekScore) => whole(e.score), detail: versus },
    { title: 'Lowest scores', rows: analysis.lowest, value: (e: WeekScore) => whole(e.score), detail: versus },
    {
      title: 'Biggest wins', rows: analysis.biggestWins,
      value: (e: WeekScore) => `+${whole(e.score - e.opponentScore)}`,
      detail: (e: WeekScore) => `Week ${e.week}, ${whole(e.score)}–${whole(e.opponentScore)} vs ${e.opponentName}`,
    },
  ];
  return (
    <div id="weeks" className="scroll-mt-20">
      <div className="hidden lg:grid lg:grid-cols-3 lg:gap-4 lg:items-start">
        {lists.map(l => (
          <section key={l.title} className="sheet">
            <h2 className="sheet-head">{l.title}</h2>
            <List rows={l.rows} value={l.value} detail={l.detail} tone={tone} />
          </section>
        ))}
      </div>
      {/* Phone: the first list is open, the other two start closed. */}
      <div className="space-y-4 lg:hidden">
        {lists.map((l, i) => (
          <details key={l.title} className="sheet group" open={i === 0}>
            <summary className="sheet-head cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              {l.title}
              <span className="text-[14px] font-medium underline group-open:hidden">Open</span>
              <span className="hidden text-[14px] font-medium underline group-open:inline">Close</span>
            </summary>
            <List rows={l.rows} value={l.value} detail={l.detail} tone={tone} />
          </details>
        ))}
      </div>
    </div>
  );
}
