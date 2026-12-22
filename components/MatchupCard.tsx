import { Matchup } from '@/lib/types';
import type { MatchupDaily } from '@/lib/week-daily';
import WinProbChart from './WinProbChart';
import WinBar from './WinBar';
import { StickerPic, type Tone } from './Portrait';

interface MatchupCardProps {
  matchup: Matchup;
  /** Win probability by day; the chart shows once the week has a point. */
  daily?: MatchupDaily | null;
}

export default function MatchupCard({ matchup, daily }: MatchupCardProps) {
  const { home, away, isLive, isFinal } = matchup;
  const started = isLive || isFinal;
  const score = (t: Matchup['home']) => (started ? t.actualScore : t.projectedScore);
  const prob = daily?.winProb.at(-1)?.left ?? null;
  // Picture colours must agree with the bar: mustard is the favourite to win the
  // week, even when the other side leads right now. With no odds (or once
  // final) the higher score is mustard.
  const odds = prob !== null && !isFinal ? Math.round(prob * 100) : null;
  const homeAhead = odds !== null ? odds > 50 : score(home) > score(away);
  const awayAhead = odds !== null ? odds < 50 : score(away) > score(home);
  const toneOf = (ahead: boolean, behind: boolean): Tone => (ahead ? 'hot' : behind ? 'cold' : 'neutral');
  const h2hTotal = matchup.h2h.homeWins + matchup.h2h.awayWins;

  const side = (t: Matchup['home'], align: string) => (
    <div className={`min-w-0 ${align}`}>
      <p className="text-[14px] font-bold leading-tight text-foreground">{t.teamName}</p>
      <p className="text-[12px] text-secondary">
        {t.ownerName}{(t.wins > 0 || t.losses > 0) && `, ${t.wins}–${t.losses}`}
      </p>
      <p className="mt-1.5 text-[28px] sm:text-[32px] font-black leading-none tabular-nums text-foreground">
        {score(t).toFixed(1)}
      </p>
      {isLive && <p className="text-[12px] text-secondary">projected {t.projectedScore.toFixed(1)}</p>}
      {!isFinal && t.playersRemainingToday > 0 && (
        <p className="text-[12px] text-secondary">{t.playersRemainingToday} game{t.playersRemainingToday !== 1 ? 's' : ''} left</p>
      )}
    </div>
  );

  return (
    <div className="sticker flex flex-col h-full">
      <div className="relative grid grid-cols-2 gap-2">
        <StickerPic teamName={home.teamName} ownerName={home.ownerName} tone={toneOf(homeAhead, awayAhead)} height={116} centered />
        <StickerPic teamName={away.teamName} ownerName={away.ownerName} tone={toneOf(awayAhead, homeAhead)} height={116} centered />
        {(matchup.isBattleOfWeek || isLive || isFinal) && (
          <span className="absolute left-1/2 bottom-0 -translate-x-1/2 whitespace-nowrap rounded-t bg-panel px-3 py-1 text-[12px] font-bold text-white">
            {[matchup.isBattleOfWeek && 'Battle of the week', isLive && 'Live', isFinal && 'Final'].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 px-0.5 pt-2">
        {side(home, '')}
        <p className="self-end pb-2 text-[12px] text-secondary">{started ? '' : 'Projected'}</p>
        {side(away, 'text-right')}
      </div>

      <div className="px-0.5 pt-2">
        {prob !== null && !isFinal && <WinBar left={prob} leftName={home.ownerName} rightName={away.ownerName} label="Win probability" />}
      </div>

      {/* The line chart only says something once a game day has finished. */}
      {daily && !isFinal && daily.winProb.some(pt => pt.kind === 'day' && pt.slot > 0) && (
        <WinProbChart daily={daily} leftName={home.teamName} rightName={away.teamName} />
      )}

      <p className="mt-auto px-0.5 pt-2 text-[12px] text-secondary">
        {h2hTotal > 0
          ? `Season series: ${home.ownerName.split(' ')[0]} ${matchup.h2h.homeWins}–${matchup.h2h.awayWins} ${away.ownerName.split(' ')[0]}`
          : 'First meeting this season'}
      </p>
    </div>
  );
}
