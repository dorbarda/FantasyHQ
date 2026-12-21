'use client';

import { useState } from 'react';
import type { TeamAnalysis } from '@/lib/analysis';
import { Sheet, Who, whole } from './shared';

type Key = 'record' | 'average' | 'best' | 'worst' | 'swing' | 'playersPerDay' | 'perPlayer' | 'pointsFor' | 'pointsAgainst';

interface Column {
  key: Key;
  label: string;
  show: (t: TeamAnalysis) => React.ReactNode;
  value: (t: TeamAnalysis) => number;
  /** A lower number is the better one. */
  low?: boolean;
  week?: (t: TeamAnalysis) => number;
}

const COLUMNS: Column[] = [
  { key: 'record', label: 'Record', show: t => `${t.wins}–${t.losses}`, value: t => t.wins },
  { key: 'average', label: 'Average', show: t => whole(t.average), value: t => t.average },
  { key: 'best', label: 'Best week', show: t => whole(t.best), value: t => t.best, week: t => t.bestWeek },
  { key: 'worst', label: 'Worst week', show: t => whole(t.worst), value: t => t.worst, week: t => t.worstWeek },
  { key: 'swing', label: 'Up or down', show: t => whole(t.swing), value: t => t.swing, low: true },
  { key: 'playersPerDay', label: 'Players a day', show: t => t.playersPerDay.toFixed(2), value: t => t.playersPerDay },
  { key: 'perPlayer', label: 'Per player', show: t => t.perPlayer.toFixed(1), value: t => t.perPlayer },
  { key: 'pointsFor', label: 'Points for', show: t => whole(t.pointsFor), value: t => t.pointsFor },
  { key: 'pointsAgainst', label: 'Points against', show: t => whole(t.pointsAgainst), value: t => t.pointsAgainst, low: true },
];

export default function SeasonSheet({ teams, note }: { teams: TeamAnalysis[]; note: string | null }) {
  const [sort, setSort] = useState<{ key: Key; flip: boolean }>({ key: 'average', flip: false });
  const active = COLUMNS.find(c => c.key === sort.key)!;
  // Best first by default; a second tap flips.
  const sorted = [...teams].sort((a, b) => (active.value(a) - active.value(b)) * (active.low ? 1 : -1) * (sort.flip ? -1 : 1));
  const pick = (key: Key) => setSort(s => ({ key, flip: s.key === key ? !s.flip : false }));
  const arrow = (key: Key) => {
    if (sort.key !== key) return null;
    return <span aria-hidden> {Boolean(active.low) !== sort.flip ? '▲' : '▼'}</span>;
  };
  // The best team of each column (record is left unmarked: it is in Standings).
  const leader = new Map(COLUMNS.filter(c => c.key !== 'record').map(c =>
    [c.key, teams.reduce((a, b) => ((c.low ? c.value(b) < c.value(a) : c.value(b) > c.value(a)) ? b : a)).teamId]));
  const best = (c: Column, t: TeamAnalysis) => leader.get(c.key) === t.teamId;

  const cell = (c: Column, t: TeamAnalysis) => (
    <>
      <span className={c.key === 'average' ? 'text-[16px] font-bold' : ''}>{c.show(t)}</span>
      {c.week && <span className="block text-[13px] font-normal text-foreground-secondary">week {c.week(t)}</span>}
    </>
  );
  const phone = COLUMNS.filter(c => !['record', 'average', 'pointsFor'].includes(c.key));

  return (
    <Sheet
      id="season"
      title="The season in numbers"
      say="Press a column name to sort by it. The best team in each column is marked in mustard."
      foot={<>Up or down: how far a usual week is from the team’s average; lower is steadier. Per player: all points ÷ all players who played. {note}</>}
    >
      {/* Desktop */}
      <div className="hidden lg:block">
        <table className="w-full border-collapse text-[15px] tabular-nums">
          <thead>
            <tr className="bg-surface-secondary text-[13px] text-foreground-strong">
              <th className="px-2.5 py-2 text-left font-semibold" colSpan={2}>Team</th>
              {COLUMNS.map(c => (
                <th key={c.key} className="px-2 py-2 text-right" aria-sort={sort.key === c.key ? 'other' : undefined}>
                  <button type="button" onClick={() => pick(c.key)} className="font-semibold hover:underline">{c.label}{arrow(c.key)}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((t, i) => (
              <tr key={t.teamId} className="border-t border-border">
                <td className="w-9 pl-3 font-semibold text-foreground-tertiary">{i + 1}</td>
                <td className="px-2 py-1.5"><Who teamName={t.teamName} ownerName={t.ownerName} /></td>
                {COLUMNS.map(c => (
                  <td key={c.key} className={`whitespace-nowrap px-2 py-1.5 text-right ${best(c, t) ? 'bg-accent-light font-bold' : ''}`}>{cell(c, t)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone and small screens */}
      <div className="lg:hidden tabular-nums">
        <div className="flex flex-wrap gap-1.5 bg-surface-secondary px-3 py-2">
          {COLUMNS.filter(c => c.key !== 'pointsFor').map(c => (
            <button
              key={c.key} type="button" onClick={() => pick(c.key)} aria-pressed={sort.key === c.key}
              className={`rounded border px-2 py-1 text-[13px] font-semibold ${sort.key === c.key ? 'border-foreground bg-foreground text-background' : 'border-border-strong bg-surface text-foreground-strong'}`}
            >
              {c.label}{arrow(c.key)}
            </button>
          ))}
        </div>
        {sorted.map((t, i) => (
          <div key={t.teamId} className="border-t border-border px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-4 text-[14px] font-semibold text-foreground-tertiary">{i + 1}</span>
              <span className="min-w-0 flex-1"><Who teamName={t.teamName} ownerName={t.ownerName} /></span>
              <span className="text-[15px]">{t.wins}–{t.losses}</span>
              <span className={`rounded px-1.5 py-1 text-[17px] font-bold ${best(COLUMNS[1], t) ? 'bg-accent-light' : ''}`}>{whole(t.average)}</span>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-1.5">
              {phone.map(c => (
                <div key={c.key} className={`rounded px-1.5 py-1 ${best(c, t) ? 'bg-accent-light font-bold' : ''}`}>
                  <dt className="text-[12px] font-normal text-foreground-secondary">{c.label}</dt>
                  <dd className="text-[15px]">{c.show(t)}{c.week && <span className="text-[12px] font-normal text-foreground-secondary"> wk {c.week(t)}</span>}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
