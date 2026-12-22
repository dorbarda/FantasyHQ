'use client';

import { useState } from 'react';
import NbaLogo from '@/components/NbaLogo';
import PlayerHeadshot from '@/components/PlayerHeadshot';
import Portrait from '@/components/Portrait';
import { ownerTeamName } from '@/lib/draft-view';
import { canonicalOwner } from '@/lib/owners';
import type { TransactionsData } from '@/lib/types';

const PHONE_SHOWN = 5;

function Face({ owner, size }: { owner: string; size: number }) {
  const name = canonicalOwner(owner);
  return (
    <span title={name}>
      <Portrait teamName={ownerTeamName(owner)} ownerName={name} size={size} />
      <span className="sr-only">{name}</span>
    </span>
  );
}

export function Managers({ teams }: { teams: TransactionsData['byFantasyTeam'] }) {
  const max = Math.max(1, ...teams.map(t => t.totalAdds));
  return (
    <section className="sheet min-w-0">
      <h2 className="sheet-head">Who picks up the most</h2>
      <p className="px-3.5 py-2.5 text-[14px] text-foreground-strong">Free agents and waivers. Trades and the draft are not counted.</p>
      {teams.map(t => {
        const rank = 1 + teams.filter(x => x.totalAdds > t.totalAdds).length;
        const ties = t.topPlayerTies ?? [];
        return (
          <div key={t.teamId} className="grid grid-cols-[18px_40px_minmax(0,1fr)_36px] items-center gap-x-2.5 gap-y-1 border-t border-border px-3.5 py-2 md:grid-cols-[18px_40px_minmax(0,1fr)_90px_minmax(0,1.1fr)]">
            <span className="text-[15px] font-semibold text-foreground-tertiary">{rank}</span>
            <Face owner={t.ownerName} size={40} />
            <span className="min-w-0">
              <span className="block break-words text-[15px] font-semibold leading-tight text-foreground">{canonicalOwner(t.ownerName)}</span>
              <span className="block break-words text-[13px] leading-snug text-foreground-tertiary">{t.teamName}</span>
            </span>
            <span className="text-right">
              <span className="block text-[17px] font-bold tabular-nums text-foreground">{t.totalAdds}</span>
              <span className="mt-1 hidden h-1.5 overflow-hidden rounded bg-surface-secondary md:block" aria-hidden>
                <span className="block h-full rounded bg-muted" style={{ width: `${(t.totalAdds / max) * 100}%` }} />
              </span>
            </span>
            <span className="col-start-3 col-end-5 flex min-w-0 items-center gap-2 text-[13px] leading-snug text-foreground-tertiary md:col-auto">
              {t.topPlayerId ? <span className="hidden md:block"><PlayerHeadshot playerId={t.topPlayerId} name={t.topPlayer} size={32} /></span> : null}
              <span className="min-w-0">
                <span className="font-semibold text-foreground md:block">{t.topPlayer}</span>{' '}
                {t.topPlayerCount} times{ties.length === 1 ? `. ${ties[0]} too.` : ties.length > 1 ? `. ${ties.length} others too.` : ''}
              </span>
            </span>
          </div>
        );
      })}
    </section>
  );
}

export function Wanted({ players }: { players: TransactionsData['topAddedPlayers'] }) {
  const [all, setAll] = useState(false);
  const least = players.at(-1)?.addCount ?? 0;
  return (
    <section className="sheet min-w-0">
      <h2 className="sheet-head">Most wanted players</h2>
      <p className="px-3.5 py-2.5 text-[14px] text-foreground-strong">Everyone picked up {least} times or more, and who picked them up.</p>
      {players.map((p, i) => (
        <div key={p.playerId} className={`${i >= PHONE_SHOWN && !all ? 'hidden md:block' : ''} border-t border-border px-3.5 py-2`}>
          <div className="flex items-center gap-2.5">
            <PlayerHeadshot playerId={p.playerId} name={p.playerName} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-[14px] font-semibold leading-tight text-foreground">{p.playerName}</span>
              <span className="flex items-center gap-1 text-[13px] text-foreground-tertiary"><NbaLogo team={p.proTeam} size={16} />{p.proTeam}</span>
            </span>
            <span className="text-[17px] font-bold tabular-nums text-foreground">{p.addCount}<span className="ml-1 text-[13px] font-medium text-foreground-tertiary">times</span></span>
            {p.nowWith !== undefined && (
              <span className="flex w-[62px] flex-col items-center text-[12px] text-secondary">
                now
                {p.nowWith ? <Face owner={p.nowWith} size={30} /> : <span className="flex h-[30px] items-center text-[13px] text-foreground">Free</span>}
              </span>
            )}
          </div>
          {p.pickedBy && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-[46px]">
              {p.pickedBy.map(by => (
                <span key={by.ownerName} className="flex items-center gap-0.5 text-[13px] font-semibold text-foreground">
                  <Face owner={by.ownerName} size={28} />{by.count > 1 && `×${by.count}`}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
      {players.length > PHONE_SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="w-full border-t border-border bg-surface-secondary py-3 text-[15px] font-semibold text-foreground md:hidden">
          {all ? 'Show fewer' : `Show ${players.length - PHONE_SHOWN} more`}
        </button>
      )}
    </section>
  );
}

export function NbaTeams({ teams, total }: { teams: TransactionsData['addsByNbaTeam']; total: number }) {
  return (
    <section className="sheet">
      <h2 className="sheet-head">Pickups by NBA team</h2>
      <p className="px-3.5 py-2.5 text-[14px] text-foreground-strong">All {total} pickups, by the NBA team the player is on today.</p>
      <ol className="columns-2 gap-7 px-3.5 pb-3 sm:columns-3 lg:columns-6">
        {teams.map(t => (
          <li key={t.team} className="flex break-inside-avoid items-center justify-between border-t border-border py-2 text-[14px] text-foreground">
            <span className="flex items-center gap-2 font-medium"><NbaLogo team={t.team} size={22} />{t.team}</span>
            <b className="tabular-nums">{t.count}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
