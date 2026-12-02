export interface PfPaEntry {
  ownerName: string;
  pointsFor: number;
  pointsAgainst: number;
}

/** Green (lowest PA) → red (highest PA), via amber in the middle. */
function paColor(value: number, min: number, max: number): string {
  if (max === min) return 'hsl(60, 70%, 45%)';
  const pct = (value - min) / (max - min); // 0 = lowest PA (best)
  return `hsl(${Math.round(140 * (1 - pct))}, 70%, 42%)`;
}

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function PfPaTable({ entries }: { entries: PfPaEntry[] }) {
  const rows = [...entries].sort((a, b) => b.pointsFor - a.pointsFor);
  const pas = rows.map(r => r.pointsAgainst);
  const minPa = Math.min(...pas);
  const maxPa = Math.max(...pas);

  return (
    <div className="mt-4 pt-4 border-t border-border">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted mb-1">
        Points For &amp; Against
      </p>
      <p className="text-[11px] text-secondary mb-3">
        PF ranked highest to lowest · PA colored green (fewest allowed) to red (most allowed)
      </p>
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-[11px] uppercase tracking-wider text-muted text-left">
            <th className="py-1.5 pr-2 font-semibold w-8">#</th>
            <th className="py-1.5 pr-2 font-semibold">Manager</th>
            <th className="py-1.5 pr-2 font-semibold text-right">PF</th>
            <th className="py-1.5 font-semibold text-right">PA</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.ownerName} className="border-t border-border">
              <td className="py-1.5 pr-2 font-mono text-muted">{i + 1}</td>
              <td className="py-1.5 pr-2 text-foreground">{r.ownerName}</td>
              <td className="py-1.5 pr-2 font-mono text-right text-foreground">{fmt(r.pointsFor)}</td>
              <td className="py-1.5 text-right">
                <span
                  className="inline-block min-w-[72px] px-2 py-0.5 rounded font-mono font-semibold text-white"
                  style={{ background: paColor(r.pointsAgainst, minPa, maxPa) }}
                >
                  {fmt(r.pointsAgainst)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
