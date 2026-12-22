import { hasEspnCredentials } from '@/lib/espn';
import { getDraftBoard, DRAFT_YEARS } from '@/lib/espn-draft';
import { CURRENT_SEASON, FIRST_SEASON } from '@/lib/season';
import { DraftBoardData } from '@/lib/types';
import { playerHistories, type PlayerHistory } from '@/lib/draft-view';
import DraftNav from '@/components/draft/DraftNav';
import DraftPicks from '@/components/draft/DraftPicks';
import DraftSummary from '@/components/draft/DraftSummary';
import PlayerHistoryView from '@/components/draft/PlayerHistory';

export const revalidate = 3600;

// The draft happens in October, but the season is named for the year it ends —
// so the newest board is the current season's once it's drafted, else last one's.
const LATEST_YEAR = CURRENT_SEASON;
const FALLBACK_YEAR = Math.max(FIRST_SEASON, CURRENT_SEASON - 1);

interface PageProps {
  searchParams: Promise<{ year?: string; view?: string }>;
}

export default async function DraftPage({ searchParams: searchParamsPromise }: PageProps) {
  const searchParams = await searchParamsPromise;
  if (!hasEspnCredentials()) {
    return (
      <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
        <h1 className="type-page-title text-foreground mb-2">Draft Board</h1>
        <p className="type-page-subtitle mt-1">ESPN credentials required.</p>
      </div>
    );
  }

  const isHistory = searchParams.view === 'history';
  const requestedYear = parseInt(searchParams.year ?? '');
  const explicitYear = DRAFT_YEARS.includes(requestedYear);
  let year = explicitYear ? requestedYear : LATEST_YEAR;

  let data: DraftBoardData | null = null;
  let error = false;

  if (!isHistory) {
    try {
      data = await getDraftBoard(year);
      // No year asked for and this season's draft hasn't happened yet →
      // open on last season's board rather than an empty one.
      if (!explicitYear && data.picks.length === 0 && FALLBACK_YEAR !== year) {
        year = FALLBACK_YEAR;
        data = await getDraftBoard(year);
      }
    } catch (err) {
      console.error('Draft board fetch failed:', err);
      error = true;
    }
  }

  let histories: PlayerHistory[] = [];
  let drafts: { year: number; label: string }[] = [];
  if (isHistory) {
    const boards = (await Promise.allSettled(DRAFT_YEARS.map(getDraftBoard)))
      .flatMap(r => (r.status === 'fulfilled' && r.value.picks.length > 0 ? [r.value] : []))
      .sort((a, b) => a.year - b.year);
    histories = playerHistories(boards);
    drafts = boards.map(b => ({ year: b.year, label: b.seasonLabel }));
    error = boards.length === 0;
  }

  const subtitle = isHistory
    ? 'Search a player to see every time he was drafted.'
    : !data || data.picks.length === 0 ? 'Who was picked, and how it turned out.'
      : data.inProgress ? `Picked before the season, checked against today. The season is running: up to ${data.gamesPlayed} games played.`
        : data.hasStats ? 'Every pick, checked against where the player finished the season.'
          : "The season has not started: picks are checked against ESPN's preseason projection.";

  return (
    <div className="min-h-screen bg-background px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-3">
        <h1 className="type-page-title text-foreground">Draft</h1>
        <p className="type-page-subtitle mt-1">{subtitle}</p>
      </div>

      <DraftNav years={DRAFT_YEARS} year={year} history={isHistory} />

      {error && <p className="text-[14px] text-secondary">Could not load draft data. Try again later.</p>}

      {isHistory && !error && <PlayerHistoryView players={histories} years={drafts} pool={200} />}

      {!isHistory && data && data.picks.length === 0 && (
        <div className="sheet px-6 py-10 text-center">
          <p className="text-[15px] font-bold text-foreground">Draft not yet held</p>
          <p className="text-[13px] text-secondary mt-1">Check back once the {data.seasonLabel} draft is complete.</p>
        </div>
      )}

      {!isHistory && data && data.picks.length > 0 && !data.hasStats && !data.hasProjections && (
        <div className="sheet px-6 py-10 text-center">
          <p className="text-[15px] font-bold text-foreground">Season hasn&apos;t started</p>
          <p className="text-[13px] text-secondary mt-1">Picks are checked once players have played games.</p>
        </div>
      )}

      {!isHistory && data && data.picks.length > 0 && (data.hasStats || data.hasProjections) && (
        <div key={data.year} className="space-y-5">
          <DraftSummary data={data} />
          <DraftPicks data={data} />
        </div>
      )}
    </div>
  );
}
