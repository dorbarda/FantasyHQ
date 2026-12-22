import Image from 'next/image';
import PlayerHeadshot from '@/components/PlayerHeadshot';
import { ownerTeamName } from '@/lib/draft-view';
import { WAIVER_GAMES_PER_WEEK, WAIVER_PPG, tradeView, type TradeSideView } from '@/lib/moves';
import { canonicalOwner } from '@/lib/owners';
import { teamLogoSrc } from '@/lib/team-logos';
import type { TradeEvent, TradedPlayer } from '@/lib/types';

const first = (name: string) => canonicalOwner(name).split(' ')[0];
const one = (n: number | null) => (n == null ? '–' : n.toFixed(1));
const whole = (n: number) => String(Math.round(n * 10) / 10);

const UP = 'bg-hot text-on-pic';
const DOWN = 'bg-cold-mid text-on-pic';
const SAME = 'bg-surface text-foreground ring-1 ring-inset ring-border';

function Change({ value }: { value: number | null }) {
  const tone = value == null || Math.abs(value) < 1 ? SAME : value > 0 ? UP : DOWN;
  const text = value == null ? '–' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`;
  return <span className={`min-w-[54px] shrink-0 rounded px-1.5 py-1 text-center text-[15px] font-bold tabular-nums ${tone}`}>{text}</span>;
}

function Player({ p }: { p: TradedPlayer }) {
  const t = p.tracker;
  return (
    <div className="flex items-center gap-2.5 border-t border-border py-2">
      <PlayerHeadshot playerId={p.playerId} name={p.playerName} size={40} />
      <span className="min-w-0 flex-1 text-[13px] leading-snug text-foreground-tertiary">
        <span className="block break-words text-[14px] font-semibold text-foreground">{p.playerName}</span>
        {t && t.after.gp > 0 ? (
          <>
            <span className="block">{one(t.after.avg)} per game, was {one(t.before.avg)}</span>
            <span className="block">{whole(t.after.pts)} points in {t.after.gp} games</span>
          </>
        ) : <span className="block">No games since the trade yet</span>}
      </span>
      <Change value={t?.avgChange ?? null} />
    </div>
  );
}

function Banner({ side, tone, flip }: { side: TradeSideView; tone: string; flip: boolean }) {
  const src = teamLogoSrc(ownerTeamName(side.team.ownerName));
  return (
    <div className={`relative h-[138px] overflow-hidden rounded-[3px] text-on-pic sm:h-[112px] ${tone}`}>
      {src && (
        <Image
          src={src} alt="" width={200} height={200}
          className={`absolute bottom-0 h-[86px] w-[86px] object-contain object-bottom sm:h-[100px] sm:w-[100px] ${flip ? '-left-1 sm:left-auto sm:-right-1' : '-right-1 sm:-left-1 sm:right-auto'}`}
        />
      )}
      <span className={`absolute left-2 right-2 top-2 leading-tight ${flip ? 'text-right sm:right-[100px]' : 'sm:left-[100px]'}`}>
        <span className="block text-[15px] font-bold sm:text-[17px]">{canonicalOwner(side.team.ownerName)}</span>
        <span className="block text-[13px]">{side.team.teamName}</span>
      </span>
    </div>
  );
}

function Compare({ label, values, winner }: { label: string; values: [string, string]; winner: 0 | 1 | null }) {
  const cell = (i: 0 | 1) => (
    <span className={`rounded py-1 text-[20px] font-black leading-tight tabular-nums ${winner == null ? SAME : winner === i ? UP : DOWN}`}>{values[i]}</span>
  );
  return (
    <div className="mt-1.5 grid grid-cols-[1fr_112px_1fr] items-center text-center text-[13px] text-foreground-strong sm:grid-cols-[1fr_130px_1fr]">
      {cell(0)}<span>{label}</span>{cell(1)}
    </div>
  );
}

function Trade({ trade, asOfPeriod }: { trade: TradeEvent; asOfPeriod?: number }) {
  const { sides, hasGames, leader, margin } = tradeView(trade, asOfPeriod);
  const [a, b] = sides;
  const date = new Date(trade.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
  const perGame = a.ppg == null || b.ppg == null || Math.abs(a.ppg - b.ppg) < 1 ? null : a.ppg > b.ppg ? 0 : 1;
  const tone = (i: 0 | 1) => (leader == null ? 'bg-neutral-pic' : leader === i ? 'bg-hot' : 'bg-cold');

  return (
    <li className="sticker min-w-0">
      <p className="px-1.5 pb-2.5 pt-1 text-[15px] leading-snug text-foreground">
        <span className="mr-2 text-[13px] text-foreground-tertiary">{date}</span>
        {!hasGames ? <b>No games since the trade yet.</b> : leader == null ? <b>About even so far.</b> : (
          <><b>{first(sides[leader].team.ownerName)} is ahead</b> by {whole(margin)} points.
            {perGame != null && perGame !== leader && <> {first(sides[perGame].team.ownerName)} has more per game.</>}</>
        )}
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        <Banner side={a} tone={tone(0)} flip={false} />
        <Banner side={b} tone={tone(1)} flip />
      </div>
      {hasGames && (
        <>
          <Compare label="total points" values={[whole(a.pts), whole(b.pts)]} winner={leader} />
          <Compare label="points per game" values={[one(a.ppg), one(b.ppg)]} winner={perGame} />
        </>
      )}
      <div className="grid gap-x-4 px-1.5 pt-3 sm:grid-cols-2">
        {sides.map(side => (
          <div key={side.team.teamId} className="min-w-0 pb-2">
            <p className="pb-1 text-[14px] font-bold text-foreground">{first(side.team.ownerName)} got</p>
            {side.players.map(p => <Player key={p.playerId} p={p} />)}
            {side.waiver && hasGames && (
              <div className="flex items-center gap-2.5 border-t border-dashed border-border-strong py-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-border-strong text-[18px] font-bold text-secondary">?</span>
                <span className="min-w-0 text-[13px] leading-snug text-foreground-tertiary">
                  <span className="block text-[14px] font-semibold text-foreground">
                    {side.waiver.count > 1 ? `${side.waiver.count} waiver players` : 'Waiver player'} (estimate)
                  </span>
                  <span className="block">{WAIVER_PPG} per game</span>
                  <span className="block">{side.waiver.pts} points in {side.waiver.games} games</span>
                </span>
              </div>
            )}
            {side.dropped.length > 0 && (
              <p className="border-t border-border pt-2 text-[13px] text-foreground-tertiary">Dropped to make room: {side.dropped.join(', ')}</p>
            )}
          </div>
        ))}
      </div>
    </li>
  );
}

export default function Trades({ trades, asOfPeriod }: { trades: TradeEvent[]; asOfPeriod?: number }) {
  return (
    <section className="sheet">
      <h2 className="sheet-head">Trades: who got more?</h2>
      {trades.length === 0 ? (
        <p className="px-3.5 py-4 text-[14px] text-foreground">No trades this season.</p>
      ) : (
        <>
          <p className="px-3.5 py-2.5 text-[14px] leading-normal text-foreground-strong">
            Points scored since the trade by the players each manager got. Total points decide.
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-1.5 px-3.5 pb-3 text-[13px] text-foreground-strong">
            {[[UP, 'better'], [DOWN, 'worse'], [SAME, 'about the same']].map(([cls, label]) => (
              <span key={label} className="flex items-center gap-1.5"><span className={`h-3.5 w-[22px] rounded-sm ${cls}`} />{label}</span>
            ))}
          </p>
          <ul className="grid items-start gap-3.5 px-2 pb-3 sm:px-3.5 xl:grid-cols-2">
            {trades.map(t => <Trade key={t.tradeId} trade={t} asOfPeriod={asOfPeriod} />)}
          </ul>
          <p className="border-t border-border px-3.5 py-3 text-[13px] leading-normal text-secondary">
            A manager who got fewer players than they gave has an empty spot, so they also get an imaginary waiver
            player: {WAIVER_PPG} points per game, {WAIVER_GAMES_PER_WEEK} games a week. The + or − next to a player is
            their points per game since the trade compared with before it. All their NBA games count, also on the bench.
          </p>
        </>
      )}
    </section>
  );
}
