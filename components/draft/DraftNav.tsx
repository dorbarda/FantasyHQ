'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

const label = (year: number) => `${year - 1}-${String(year).slice(2)}`;

export default function DraftNav({ years, year, history }: { years: number[]; year: number; history: boolean }) {
  const router = useRouter();
  const newest = [...years].sort((a, b) => b - a);
  const tab = (active: boolean) =>
    `flex-1 px-1 py-2.5 text-center text-[16px] font-semibold sm:flex-none ${active ? 'text-foreground shadow-[inset_0_-3px_0_var(--foreground)]' : 'text-secondary'}`;

  return (
    <div className="mb-4 space-y-3.5">
      <nav className="flex gap-6 border-b border-border-strong" aria-label="Draft views">
        <Link href="/draft" className={tab(!history)} aria-current={history ? undefined : 'page'}>Draft board</Link>
        <Link href="/draft?view=history" className={tab(history)} aria-current={history ? 'page' : undefined}>Player history</Link>
      </nav>
      {!history && (
        <>
          <select
            value={year} onChange={e => router.push(`/draft?year=${e.target.value}`)} aria-label="Season"
            className="h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-[16px] font-semibold text-foreground sm:hidden"
          >
            {newest.map(y => <option key={y} value={y}>Season {label(y)}</option>)}
          </select>
          <nav className="hidden flex-wrap gap-1.5 sm:flex" aria-label="Season">
            {newest.map(y => (
              <Link
                key={y} href={`/draft?year=${y}`} aria-current={y === year ? 'page' : undefined}
                className={`rounded-md border px-3 py-2 text-[14px] ${y === year ? 'border-panel bg-panel font-semibold text-white' : 'border-border-strong bg-surface font-medium text-foreground'}`}
              >
                {label(y)}
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
