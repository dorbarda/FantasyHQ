import { OwnerCareer } from '@/lib/types';
import OwnerAvatar from './OwnerAvatar';

interface HallOfFameProps {
  careers: OwnerCareer[];
  /** Owner → team name, for the portraits. */
  teams: Record<string, string>;
}

export default function HallOfFame({ careers, teams }: HallOfFameProps) {
  return (
    <div className="sheet">
      <p className="sheet-head">Hall of fame</p>
      {/* Column headers */}
      <div className="grid grid-cols-[1fr_34px_46px_46px_52px] sm:grid-cols-[1fr_60px_72px_56px_72px_72px] gap-x-1.5 sm:gap-x-2 px-3 py-2 border-b border-border bg-surface-secondary">
        <span className="text-[11px] font-semibold text-secondary">Owner</span>
        <span className="text-[11px] font-semibold text-secondary text-right">Titles</span>
        <span className="text-[11px] font-semibold text-secondary text-right">W–L</span>
        <span className="text-[11px] font-semibold text-secondary text-right">Win%</span>
        <span className="text-[11px] font-semibold text-secondary text-right">Avg/wk</span>
        <span className="hidden sm:block text-[11px] font-semibold text-secondary text-right">Best</span>
      </div>

      {careers.map((c, idx) => (
        <div
          key={c.ownerName}
          className={`
            grid grid-cols-[1fr_34px_46px_46px_52px] sm:grid-cols-[1fr_60px_72px_56px_72px_72px] gap-x-1.5 sm:gap-x-2 items-center px-3 py-2
            transition-colors hover:bg-surface
            ${idx < careers.length - 1 ? 'border-b border-border' : ''}
          `}
        >
          {/* Owner */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:block"><OwnerAvatar ownerName={c.ownerName} teamName={teams[c.ownerName] ?? ''} size={32} /></span>
            <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5">
              <p className="text-[13px] font-bold leading-tight text-foreground">{c.ownerName}</p>
              {idx === 0 && c.championships > 0 && (
                <span className="text-[10px] font-extrabold bg-panel text-white rounded px-1.5 py-0.5">
                  GOAT
                </span>
              )}
            </div>
            <p className="text-[11px] text-secondary">{c.seasonsPlayed} season{c.seasonsPlayed !== 1 ? 's' : ''}</p>
            </div>
          </div>

          {/* Championships */}
          <div className="flex justify-end items-center">
            {c.championships > 0 ? (
              <span className="w-5 rounded bg-hot text-on-pic text-center text-[12px] font-extrabold leading-5 tabular-nums">{c.championships}</span>
            ) : (
              <span className="text-[13px] text-muted">–</span>
            )}
          </div>

          {/* W-L */}
          <span className="text-[12px] sm:text-[13px] font-medium text-foreground text-right tabular-nums">
            {c.totalWins}–{c.totalLosses}
          </span>

          {/* Win% */}
          <span className="text-[12px] sm:text-[13px] font-semibold text-right tabular-nums text-foreground">
            {c.winPct.toFixed(1)}%
          </span>

          {/* Avg weekly score */}
          <span className="text-[12px] sm:text-[12px] sm:text-[13px] font-medium text-foreground text-right tabular-nums">
            {c.avgWeeklyScore.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </span>

          {/* Best season record */}
          <span className="hidden sm:block text-[13px] font-medium text-muted text-right tabular-nums">
            {c.bestSeasonRecord}
          </span>
        </div>
      ))}
    </div>
  );
}
