import NbaLogo from './NbaLogo';
import OwnerAvatar from './OwnerAvatar';
import PlayerHeadshot from './PlayerHeadshot';
import type { WeekPickups } from '@/lib/types';

/**
 * The week's best pickup, then what every manager got from his pickups.
 * Only points scored as a starter count; trades don't (docs/RECAP-SPEC.md §8).
 */
export default function RecapPickups({ pickups }: { pickups: WeekPickups | null }) {
  if (!pickups || pickups.teams.every(t => t.pickups === 0)) return null;

  return (
    <section className="mb-6">
      <p className="type-section-label mb-3">Pickup Points</p>

      {pickups.best.map(p => (
        <div key={`${p.playerId}-${p.ownerName}`} className="bg-surface border border-border rounded-2xl p-4 mb-3 flex items-center gap-3">
          <PlayerHeadshot playerId={p.playerId} name={p.playerName} size={48} />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">Pickup of the week</p>
            <div className="flex items-center gap-1.5 min-w-0">
              <NbaLogo team={p.proTeam} size={18} />
              <span className="text-[16px] font-black text-foreground truncate">{p.playerName}</span>
            </div>
            <p className="text-[12px] text-secondary">
              {p.ownerName} · {p.games} {p.games === 1 ? 'game' : 'games'} · {(p.points / p.games).toFixed(1)} avg
            </p>
          </div>
          <span className="text-[24px] font-black tabular-nums text-accent-text shrink-0">{p.points.toFixed(1)}</span>
        </div>
      ))}

      <div className="bg-surface border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-3 sm:gap-3 sm:px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
          <span className="w-5 text-right">#</span>
          <span className="flex-1">Manager</span>
          <span className="w-6 text-right sm:w-8">GP</span>
          <span className="w-12 text-right sm:w-14">Total</span>
          <span className="w-9 text-right sm:w-12">AVG</span>
        </div>
        {pickups.teams.map((t, i) => (
          <div key={t.ownerName} className="flex items-center gap-2 px-3 sm:gap-3 sm:px-4 py-2.5 border-t border-surface-secondary tabular-nums">
            <span className="w-5 text-right text-[12px] font-bold text-muted">{i + 1}</span>
            <OwnerAvatar ownerName={t.ownerName} teamName={t.teamName} size={32} />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold leading-tight text-foreground">{t.ownerName}</p>
              <p className="text-[11px] text-secondary">
                {t.pickups} {t.pickups === 1 ? 'pickup' : 'pickups'} · {t.share.toFixed(1)}%
              </p>
            </div>
            <span className="w-6 text-right sm:w-8 text-[12px] text-secondary">{t.games}</span>
            <span className="w-12 text-right sm:w-14 text-[14px] font-black text-foreground">{t.points.toFixed(1)}</span>
            <span className="w-9 text-right sm:w-12 text-[13px] font-semibold text-secondary">{t.avgPoints?.toFixed(1) ?? '–'}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Free agents and waivers added during the matchup. Starter games only; trades not counted. % is the share of the team&apos;s score.
      </p>
    </section>
  );
}
