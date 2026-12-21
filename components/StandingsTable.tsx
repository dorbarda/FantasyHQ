import { StandingEntry } from '@/lib/types';
import Portrait, { StickerPic, type Tone } from './Portrait';

/** From the league's ESPN settings. */
const PLAYOFF_TEAMS = 8;

const tone = (e: StandingEntry): Tone => (e.streak.count === 0 ? 'neutral' : e.streak.type === 'W' ? 'hot' : 'cold');
const streakText = (e: StandingEntry) =>
  e.streak.count === 0 ? '' : `${e.streak.type === 'W' ? 'Won' : 'Lost'} ${e.streak.count}`;
const points = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Sticker({ e, compact = false }: { e: StandingEntry; compact?: boolean }) {
  return (
    <li className="sticker flex flex-col">
      <StickerPic teamName={e.teamName} ownerName={e.ownerName} tone={tone(e)} height={compact ? 92 : 150}>
        <span className={`absolute left-2 top-2 font-black leading-none ${compact ? 'text-[30px]' : 'text-[52px]'}`}>{e.rank}</span>
        {!compact && (
          <p className="absolute left-2 bottom-2 text-[13px] font-bold leading-tight">
            {streakText(e)}
            {e.powerRank !== undefined && <span className="block font-medium">Power {e.powerRank}</span>}
          </p>
        )}
      </StickerPic>
      <p className="mt-2 px-0.5 text-[13px] sm:text-[15px] font-bold leading-tight text-foreground">{e.teamName}</p>
      <p className="px-0.5 text-[12px] text-secondary">{e.ownerName}</p>
      <p className="mt-auto pt-1.5 px-0.5 flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums text-foreground">
        <span className="text-[20px] sm:text-[26px] font-black">{e.wins}–{e.losses}</span>
        {compact && e.streak.count > 0 && <span className="text-[12px] font-bold">{e.streak.type}{e.streak.count}</span>}
        <span className={`text-[12px] sm:text-[14px] font-medium ${compact ? 'w-full' : ''}`}>
          {points(e.points)}{!compact && ' pts'}
        </span>
      </p>
    </li>
  );
}

function PlayoffLine() {
  return (
    <div className="flex items-center gap-3 text-[13px] font-extrabold text-on-page">
      <span className="flex-1 border-t-4 border-dashed border-current" />
      Playoff line
      <span className="flex-1 border-t-4 border-dashed border-current" />
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-medium text-on-page">
      <span className="flex items-center gap-1.5"><i className="w-4 h-4 rounded-sm border-2 border-white bg-hot" /> Won last week</span>
      <span className="flex items-center gap-1.5"><i className="w-4 h-4 rounded-sm border-2 border-white bg-cold" /> Lost last week</span>
      <span className="hidden md:inline">Power is the rank by points per player over the last 3 weeks.</span>
    </div>
  );
}

export default function StandingsTable({ standings }: { standings: StandingEntry[] }) {
  const inside = standings.slice(0, PLAYOFF_TEAMS);
  const outside = standings.slice(PLAYOFF_TEAMS);

  return (
    <>
      {/* Desktop: every team is a sticker. */}
      <div className="hidden md:block space-y-5">
        <ul className="grid grid-cols-4 gap-5">{inside.map(e => <Sticker key={e.teamId} e={e} />)}</ul>
        {outside.length > 0 && (
          <>
            <PlayoffLine />
            <ul className="grid grid-cols-4 gap-5">{outside.map(e => <Sticker key={e.teamId} e={e} />)}</ul>
          </>
        )}
        <Legend />
      </div>

      {/* Phone: top three as stickers, the rest as one short sheet. */}
      <div className="md:hidden space-y-3">
        <ul className="grid grid-cols-3 gap-2">{standings.slice(0, 3).map(e => <Sticker key={e.teamId} e={e} compact />)}</ul>
        <ol className="sheet">
          {standings.slice(3).map(e => (
            <li key={e.teamId}>
              {e.rank === PLAYOFF_TEAMS + 1 && (
                <p className="bg-panel text-white text-center text-[12px] font-bold py-1.5">Playoff line</p>
              )}
              <div className="flex items-center gap-2.5 px-2.5 py-2 border-b border-border">
                <span className="w-5 text-center text-[15px] font-extrabold text-foreground">{e.rank}</span>
                <Portrait teamName={e.teamName} ownerName={e.ownerName} tone={tone(e)} />
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-bold leading-tight text-foreground">{e.teamName}</p>
                  <p className="text-[12px] text-secondary">{e.ownerName}</p>
                </div>
                <p className="text-right tabular-nums text-foreground">
                  <span className="block text-[16px] font-extrabold leading-tight">{e.wins}–{e.losses}</span>
                  <span className="block text-[11px] text-secondary">{e.streak.count > 0 && `${e.streak.type}${e.streak.count}`}</span>
                </p>
                <span className="w-[68px] text-right text-[13px] font-medium tabular-nums text-foreground">{points(e.points)}</span>
              </div>
            </li>
          ))}
        </ol>
        <Legend />
      </div>
    </>
  );
}
