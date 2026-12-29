import NbaLogo from './NbaLogo';
import PlayerHeadshot from './PlayerHeadshot';
import type { NegativeGame } from '@/lib/types';

/** Every game a starter finished below zero this week, worst first. Bench and IR are left out. */
export default function RecapNegativeGames({ games }: { games: (NegativeGame & { day: string })[] | null }) {
  if (!games) return null;

  return (
    <section className="mb-6">
      <p className="type-section-label mb-3">Negative Games</p>
      <div className="bg-surface border border-border rounded-2xl overflow-hidden">
        {games.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-secondary">No starter finished below zero this week.</p>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <span className="flex-1">Player</span>
              <span className="w-10 text-right">Day</span>
              <span className="w-14 text-right">Points</span>
            </div>
            {games.map(g => (
              <div
                key={`${g.playerId}-${g.scoringPeriodId}`}
                className="flex items-center gap-3 px-4 py-2.5 border-t border-surface-secondary tabular-nums"
              >
                <PlayerHeadshot playerId={g.playerId} name={g.playerName} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <NbaLogo team={g.proTeam} size={16} />
                    <span className="text-[13px] font-bold text-foreground truncate">{g.playerName}</span>
                  </div>
                  <p className="text-[11px] text-secondary truncate">{g.ownerName}</p>
                </div>
                <span className="w-10 text-right text-[12px] text-secondary">{g.day}</span>
                <span className="w-14 text-right text-[14px] font-black text-negative">{g.fantasyPoints.toFixed(1)}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
