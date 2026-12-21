import { hasEspnCredentials } from '@/lib/espn';
import { getAllRecords } from '@/lib/espn-records';
import { readSnapshot, formatSnapshotDate } from '@/lib/snapshots';
import { canonicalOwner } from '@/lib/owners';
import type { MatchupDepthData, RecordsData } from '@/lib/types';
import SuperlativesGrid from '@/components/SuperlativesGrid';
import H2HMatrix from '@/components/H2HMatrix';
import HallOfFame from '@/components/HallOfFame';

export const revalidate = 3600;

export default async function RecordsPage() {
  let data: RecordsData | null = null;
  let asOf: string | null = null;

  const snap = readSnapshot<RecordsData>('records');
  if (snap) {
    data = snap.data;
    asOf = snap.generatedAt;
  } else if (hasEspnCredentials()) {
    try {
      data = await getAllRecords();
    } catch (err) {
      console.error('Records fetch failed:', err);
    }
  } else {
    return (
      <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="type-page-title text-foreground mb-2">Records</h1>
        <p className="type-page-subtitle mt-1">
          ESPN credentials required to compute all-time records.
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="type-page-title text-foreground mb-2">Records</h1>
        <p className="type-page-subtitle mt-1">Could not load records — try again later.</p>
      </div>
    );
  }

  // Each owner's current team picks the portrait; old team names have none.
  const teams = Object.fromEntries(
    (readSnapshot<MatchupDepthData>('matchup-depth')?.data.rows ?? [])
      .map((r) => [canonicalOwner(r.ownerName), r.teamName]),
  );

  return (
    <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="mb-5">
        <h1 className="type-page-title text-foreground">Records</h1>
        <p className="type-page-subtitle mt-1">
          All-time stats across every season
          {asOf && <span> · updated {formatSnapshotDate(asOf)}</span>}
        </p>
      </div>

      {/* ── Hall of Fame ──────────────────────────────────────── */}
      <section className="mb-7">
        <HallOfFame careers={data.hallOfFame} teams={teams} />
      </section>

      {/* ── All-Time Records ──────────────────────────────────── */}
      <section className="mb-7">
        <h2 className="type-section-label">All-time records</h2>
        <p className="text-[12px] text-on-page mb-3">Weekly score records count one-week matchups only.</p>
        <SuperlativesGrid superlatives={data.superlatives} teams={teams} />
      </section>

      {/* ── Head-to-Head Matrix ───────────────────────────────── */}
      <section>
        <H2HMatrix h2hMap={data.h2hMap} ownerNames={data.ownerNames} />
      </section>
    </div>
  );
}
