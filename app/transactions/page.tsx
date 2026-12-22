import { hasEspnCredentials, getTransactions } from '@/lib/espn';
import { readSnapshot, formatSnapshotDate } from '@/lib/snapshots';
import type { TransactionsData } from '@/lib/types';
import Trades from '@/components/moves/Trades';
import { Managers, NbaTeams, Wanted } from '@/components/moves/Pickups';

export const revalidate = 3600; // refresh hourly

export default async function TransactionsPage() {
  let data: TransactionsData | null = null;
  let asOf: string | null = null;
  let error = false;

  const snap = readSnapshot<TransactionsData>('transactions');
  if (snap) {
    data = snap.data;
    asOf = snap.generatedAt;
  } else if (hasEspnCredentials()) {
    try {
      data = await getTransactions();
    } catch (err) {
      console.error('Transactions fetch failed:', err);
      error = true;
    }
  } else {
    error = true;
  }

  const trades = data?.trades.length ?? 0;

  return (
    <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-4">
        <h1 className="type-page-title text-foreground">Moves</h1>
        <p className="type-page-subtitle mt-1">
          {data ? `Trades and pickups this season: ${trades} trade${trades === 1 ? '' : 's'}, ${data.totalAdds} pickups.` : 'Trades and pickups this season.'}
          {asOf && ` Updated ${formatSnapshotDate(asOf)}.`}
        </p>
      </div>

      {error && <p className="text-[14px] text-secondary">Could not load the moves. Try again later.</p>}

      {data && data.totalAdds === 0 && trades === 0 && (
        <div className="sheet px-6 py-10 text-center">
          <p className="text-[15px] font-bold text-foreground">No moves yet this season</p>
        </div>
      )}

      {data && (data.totalAdds > 0 || trades > 0) && (
        <div className="space-y-5">
          <Trades trades={data.trades} asOfPeriod={data.asOfPeriod} />
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Managers teams={data.byFantasyTeam} />
            <Wanted players={data.topAddedPlayers} />
          </div>
          <NbaTeams teams={data.addsByNbaTeam} total={data.totalAdds} />
        </div>
      )}
    </div>
  );
}
