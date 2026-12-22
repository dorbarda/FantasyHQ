import PlayerHeadshot from '../PlayerHeadshot';
import Portrait from '../Portrait';
import { ownerTeamName, toneOf, type PickTone } from '@/lib/draft-view';

/** Mustard = did better than the pick, teal = did worse. One meaning everywhere. */
export const TONE: Record<PickTone, string> = {
  up2: 'bg-hot text-on-pic',
  up1: 'bg-hot-light text-on-pic',
  same: 'bg-surface text-foreground',
  down1: 'bg-cold-light text-on-pic',
  down2: 'bg-cold-mid text-on-pic',
  none: 'bg-surface-secondary text-foreground',
};

/** "+73", "−192", "0", or "–" when there is nothing to compare. */
export function places(n: number | null): string {
  if (n == null) return '–';
  const r = Math.round(n * 10) / 10;
  if (r === 0) return '0';
  return `${r > 0 ? '+' : '−'}${Math.abs(r)}`;
}

export interface Move {
  pick: number;
  rank: number | null;
  didNotPlay: boolean;
  projected: boolean;
}

/** "#91 → #18": picked 91st, now 18th. */
export function moveText({ pick, rank, didNotPlay, projected }: Move, pool: number): string {
  if (didNotPlay) return `#${pick}, did not play`;
  if (rank == null) return `#${pick}, no data`;
  const to = rank > pool ? `>${pool}` : `#${rank}`;
  return `#${pick} → ${projected ? 'projected ' : ''}${to}`;
}

export function Chip({ value, className = '' }: { value: number | null; className?: string }) {
  const tone = toneOf(value);
  return (
    <span className={`inline-block min-w-[56px] shrink-0 rounded px-1.5 py-1 text-center text-[15px] font-bold tabular-nums ${TONE[tone]} ${tone === 'same' ? 'ring-1 ring-inset ring-border' : ''} ${className}`}>
      {places(value)}
    </span>
  );
}

const KEY: [PickTone, string][] = [
  ['up2', '10 or more places better'],
  ['up1', '4–9 better'],
  ['same', 'within 3 places'],
  ['down1', '4–10 worse'],
  ['down2', '11 or more worse'],
];

export function Legend({ className = '' }: { className?: string }) {
  return (
    <p className={`flex flex-wrap gap-x-4 gap-y-1.5 px-3.5 pb-3 text-[13px] text-foreground-strong ${className}`}>
      {KEY.map(([tone, label]) => (
        <span key={tone} className="flex items-center gap-1.5">
          <span className={`h-3.5 w-[22px] rounded-sm border border-border-strong ${TONE[tone]}`} />
          {label}
        </span>
      ))}
    </p>
  );
}

export function OwnerPic({ owner, size = 34 }: { owner: string; size?: number }) {
  return <Portrait teamName={ownerTeamName(owner)} ownerName={owner} size={size} />;
}

export function Face({ playerId, name, size = 36 }: { playerId: number; name: string; size?: number }) {
  return <PlayerHeadshot playerId={playerId} name={name} size={size} />;
}
