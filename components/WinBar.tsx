/**
 * Win chance as a two-colour bar. Mustard is always the favourite and teal the
 * underdog, and the favourite is named, so the bar can't be read backwards.
 */
export default function WinBar({
  left, leftName, rightName, label = 'Win chance',
}: {
  left: number; leftName: string; rightName: string; label?: string;
}) {
  const l = Math.round(left * 100);
  const r = 100 - l;
  // First names, unless both sides share one.
  const first = (name: string) => name.trim().split(/\s+/)[0] || name;
  const same = first(leftName) === first(rightName);
  const favourite = l === r ? null : l > r ? leftName : rightName;

  const percent = (value: number, leads: boolean) => (
    <span className={leads
      ? 'rounded bg-hot px-1.5 py-0.5 text-[17px] font-extrabold text-on-pic'
      : 'px-1.5 text-[14px] font-medium text-secondary'}
    >
      {value}%
    </span>
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-2 tabular-nums">
        {percent(l, l > r)}
        <span className="min-w-0 text-center leading-tight">
          <span className="block text-[11px] text-secondary">{label}</span>
          <span className="block text-[13px] font-bold text-foreground">
            {favourite ? `${same ? favourite : first(favourite)} is favourite` : 'Even'}
          </span>
        </span>
        {percent(r, r > l)}
      </div>
      <div className="mt-1 flex h-2.5 gap-0.5" aria-hidden>
        <span className={`rounded-sm ${l >= r ? 'bg-hot' : 'bg-cold'}`} style={{ width: `${l}%` }} />
        <span className={`rounded-sm ${r > l ? 'bg-hot' : 'bg-cold'}`} style={{ width: `${r}%` }} />
      </div>
    </div>
  );
}
