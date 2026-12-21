/** Win chance as a two-colour bar: hot is the favourite, cold the underdog. */
export default function WinBar({ left, label = 'Win chance' }: { left: number; label?: string }) {
  const l = Math.round(left * 100);
  const r = 100 - l;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[14px] font-extrabold tabular-nums text-foreground">
        <span>{l}%</span>
        <span className="text-[12px] font-normal text-secondary">{label}</span>
        <span>{r}%</span>
      </div>
      <div className="mt-1 flex h-2.5 gap-0.5" aria-hidden>
        <span className={`rounded-sm ${l >= r ? 'bg-hot' : 'bg-cold'}`} style={{ width: `${l}%` }} />
        <span className={`rounded-sm ${r > l ? 'bg-hot' : 'bg-cold'}`} style={{ width: `${r}%` }} />
      </div>
    </div>
  );
}
