/* eslint-disable @next/next/no-img-element -- remote ESPN headshot, fixed size */
import { StickerPic, type Tone } from '../Portrait';
import { draftTeams, extremePick, ownerTeamName, pickRank, pickValue, type DraftTeamView } from '@/lib/draft-view';
import { canonicalOwner } from '@/lib/owners';
import type { DraftBoardData, DraftPick } from '@/lib/types';
import { Face, OwnerPic, moveText, places } from './parts';

const HOW = 'For each pick: places gained or lost, compared with a normal pick in the same round. Added up for rounds 1–10.';

export const moveOf = (data: DraftBoardData, p: DraftPick) =>
  moveText({ pick: p.overallPick, rank: pickRank(data, p), didNotPlay: p.didNotPlay, projected: !data.hasStats }, data.poolSize);

function Sticker({ pic, label, name, children }: { pic: React.ReactNode; label: string; name: string; children: React.ReactNode }) {
  return (
    <li className="sticker min-w-0">
      {pic}
      <p className="px-1.5 pt-2 text-[14px] text-foreground-strong">{label}</p>
      <p className="px-1.5 text-[16px] font-bold leading-snug text-foreground">{name}</p>
      <div className="px-1.5 pb-1 text-[14px] leading-snug text-secondary">{children}</div>
    </li>
  );
}

const Big = ({ value }: { value: number | null }) => (
  <p className="absolute left-2.5 top-2 text-[27px] font-black leading-none tracking-tight tabular-nums">{places(value)}</p>
);

function TeamSticker({ team, label, tone }: { team: DraftTeamView; label: string; tone: Tone }) {
  return (
    <Sticker
      label={label} name={team.owner}
      pic={(
        <StickerPic teamName={ownerTeamName(team.owner)} ownerName={team.owner} tone={tone}>
          <Big value={team.score} />
        </StickerPic>
      )}
    >
      {team.teamName}
    </Sticker>
  );
}

function PlayerSticker({ data, pick, label, tone }: { data: DraftBoardData; pick: DraftPick; label: string; tone: Tone }) {
  return (
    <Sticker
      label={label} name={pick.playerName}
      pic={(
        <div className={`relative h-[122px] overflow-hidden rounded-[3px] text-on-pic ${tone === 'hot' ? 'bg-hot' : 'bg-cold'}`}>
          <img
            src={`https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${pick.playerId}.png&w=350&h=254`}
            alt="" className="absolute -right-4 bottom-0 h-[92px] w-auto max-w-none"
          />
          <Big value={pickValue(data, pick)} />
        </div>
      )}
    >
      <p>{moveOf(data, pick)}</p>
      <p>{canonicalOwner(pick.ownerName)}</p>
    </Sticker>
  );
}

function Mini({ data, pick }: { data: DraftBoardData; pick: DraftPick | null }) {
  if (!pick) return <span>–</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Face playerId={pick.playerId} name={pick.playerName} size={32} />
      <span className="min-w-0 text-[13px] leading-snug text-foreground-tertiary">
        <span className="block truncate font-semibold text-foreground">{pick.playerName}</span>
        {moveOf(data, pick)}
      </span>
    </span>
  );
}

/** Score bar: mustard above zero, teal below. */
function Bar({ score, min, max }: { score: number; min: number; max: number }) {
  const span = max - min || 1;
  const zero = (-min / span) * 100;
  const width = (Math.abs(score) / span) * 100;
  return (
    <span className="relative block h-4" aria-hidden>
      <span
        className={`absolute inset-y-0 ${score > 0 ? 'rounded-r bg-hot' : 'rounded-l bg-cold'}`}
        style={score > 0 ? { left: `${zero}%`, width: `${width}%` } : { right: `${100 - zero}%`, width: `${width}%` }}
      />
      <span className="absolute -inset-y-1 w-px bg-muted" style={{ left: `${zero}%` }} />
    </span>
  );
}

const ROW = 'grid grid-cols-[18px_34px_minmax(0,1.2fr)_60px_minmax(40px,0.7fr)_minmax(0,1.3fr)_minmax(0,1.3fr)] items-center gap-2.5 px-3.5';

export default function DraftSummary({ data }: { data: DraftBoardData }) {
  const teams = draftTeams(data);
  const best = extremePick(data, 'best');
  const worst = extremePick(data, 'worst');
  const min = Math.min(0, ...teams.map(t => t.score));
  const max = Math.max(0, ...teams.map(t => t.score));

  return (
    <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-start">
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:grid-cols-2">
        {teams.length > 1 && (
          <>
            <TeamSticker team={teams[0]} label="Best draft" tone="hot" />
            <TeamSticker team={teams[teams.length - 1]} label="Weakest draft" tone="cold" />
          </>
        )}
        {best && <PlayerSticker data={data} pick={best} label="Best of rounds 1–10" tone="hot" />}
        {worst && <PlayerSticker data={data} pick={worst} label="Worst of rounds 1–10" tone="cold" />}
      </ul>

      <section className="sheet hidden min-w-0 lg:block">
        <h2 className="sheet-head">Who drafted best</h2>
        <p className="px-3.5 py-2.5 text-[14px] leading-normal text-foreground-strong">{HOW}</p>
        <div className={`${ROW} border-t border-border bg-surface-secondary py-2 text-[13px] font-semibold text-foreground-strong`}>
          <span /><span /><span>Team</span><span className="text-right">Score</span><span /><span>Best pick</span><span>Worst pick</span>
        </div>
        {teams.map((t, i) => (
          <div key={t.teamId} className={`${ROW} border-t border-border py-1.5`}>
            <span className="text-[15px] font-semibold text-foreground-tertiary">{i + 1}</span>
            <OwnerPic owner={t.owner} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold leading-tight text-foreground">{t.owner}</span>
              <span className="block truncate text-[13px] leading-snug text-foreground-tertiary">{t.teamName}</span>
            </span>
            <span className="text-right text-[16px] font-bold tabular-nums text-foreground">{places(t.score)}</span>
            <Bar score={t.score} min={min} max={max} />
            <Mini data={data} pick={t.best} />
            <Mini data={data} pick={t.worst} />
          </div>
        ))}
      </section>
    </div>
  );
}
