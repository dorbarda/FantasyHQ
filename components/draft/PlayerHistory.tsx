'use client';

/* eslint-disable @next/next/no-img-element -- remote ESPN headshot, fixed size */
import { useState } from 'react';
import { toneOf, type PlayerHistory as History } from '@/lib/draft-view';
import NbaLogo from '../NbaLogo';
import { Chip, Face, Legend, OwnerPic, TONE, moveText } from './parts';

const SHOWN = 12;
const MAX_RESULTS = 10;

const short = (label: string) => label.slice(2); // "2026-27" → "26-27"

function Card({ h, pool }: { h: History; pool: number }) {
  const n = h.seasons.length;
  return (
    <section className="sheet grid md:grid-cols-[320px_minmax(0,1fr)]">
      <div className="border-border p-3 md:border-r">
        <div className="relative h-[122px] overflow-hidden rounded-[3px] bg-neutral-pic text-on-pic">
          <img
            src={`https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${h.playerId}.png&w=350&h=254`}
            alt="" className="absolute bottom-0 right-0 h-[100px] w-auto max-w-none"
          />
          <h2 className="absolute left-2.5 top-2.5 max-w-[150px] text-[21px] font-black leading-tight">{h.name}</h2>
          <p className="absolute bottom-2.5 left-2.5 text-[14px]">
            {h.position}, <NbaLogo team={h.proTeam} size={14} className="mr-0.5 -mt-0.5" />{h.proTeam}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-3 text-[14px] leading-snug text-foreground-strong">
          {[[n, n === 1 ? 'time drafted' : 'times drafted'], [`#${Math.round(h.avgPick)}`, 'average pick'], [`${h.beat} of ${n}`, 'beat his pick']].map(([big, label]) => (
            <p key={label}><span className="block text-[23px] font-bold leading-tight text-foreground">{big}</span>{label}</p>
          ))}
        </div>
      </div>
      <div>
        {h.seasons.map(s => (
          <div key={s.year} className="flex items-center gap-2.5 border-t border-border px-3.5 py-2">
            <OwnerPic owner={s.owner} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold leading-tight text-foreground">{s.seasonLabel}</span>
              <span className="block text-[13px] leading-snug text-foreground-tertiary">
                {s.owner}, {moveText(s, pool)}{s.live && !s.didNotPlay ? ' so far' : ''}
              </span>
            </span>
            <Chip value={s.value} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Regulars({ players, years, pool }: { players: History[]; years: { year: number; label: string }[]; pool: number }) {
  const [all, setAll] = useState(false);
  const list = all ? players : players.slice(0, SHOWN);
  const cells = (h: History) => years.map(y => h.seasons.find(s => s.year === y.year)!);
  return (
    <section className="sheet">
      <h2 className="sheet-head">Picked in all {years.length} drafts</h2>
      <p className="px-3.5 py-2.5 text-[14px] leading-normal text-foreground-strong">
        The number is his pick that year. The colour shows if he played better or worse than that. Sorted by average pick.
      </p>
      <Legend />

      {/* Phone */}
      <div className="md:hidden">
        <div className="grid grid-cols-7 gap-[3px] border-t border-border bg-surface-secondary px-3 py-2 text-center text-[12px] font-semibold text-foreground-strong">
          {years.map(y => <span key={y.year}>{short(y.label)}</span>)}
        </div>
        {list.map(h => (
          <div key={h.playerId} className="border-t border-border px-3 py-2.5">
            <div className="mb-2 flex items-center gap-2.5">
              <Face playerId={h.playerId} name={h.name} />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-tight text-foreground">{h.name}</span>
                <span className="block text-[13px] text-foreground-tertiary">Average #{Math.round(h.avgPick)}, beat his pick {h.beat} of {h.seasons.length}</span>
              </span>
            </div>
            <div className="grid grid-cols-7 gap-[3px] text-center">
              {cells(h).map(s => (
                <span key={s.year} title={moveText(s, pool)} className={`rounded-sm py-1 text-[15px] font-semibold ${TONE[toneOf(s.value)]} ${toneOf(s.value) === 'same' ? 'ring-1 ring-inset ring-border' : ''}`}>
                  {s.pick}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-center text-[15px] text-foreground">
          <thead>
            <tr className="bg-surface-secondary text-[13px] font-semibold text-foreground-strong">
              <th className="border-t border-border px-3.5 py-2 text-left">Player</th>
              {years.map(y => <th key={y.year} className="border-t border-border px-1.5 py-2">{y.label}</th>)}
              <th className="border-t border-border px-1.5 py-2">Average pick</th>
              <th className="border-t border-border px-1.5 py-2">Beat his pick</th>
            </tr>
          </thead>
          <tbody>
            {list.map(h => (
              <tr key={h.playerId}>
                <td className="border-t border-border px-3.5 py-1.5 text-left">
                  <span className="flex items-center gap-2.5 font-semibold"><Face playerId={h.playerId} name={h.name} />{h.name}</span>
                </td>
                {cells(h).map(s => (
                  <td key={s.year} title={moveText(s, pool)} className={`border-l border-t border-border font-semibold ${TONE[toneOf(s.value)]}`}>#{s.pick}</td>
                ))}
                <td className="border-l border-t border-border">#{Math.round(h.avgPick)}</td>
                <td className="border-l border-t border-border">{h.beat} of {h.seasons.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {players.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="w-full border-t border-border px-3.5 py-3 text-left text-[14px] font-medium text-foreground underline">
          {all ? 'Show fewer' : `Show all ${players.length} players`}
        </button>
      )}
    </section>
  );
}

export default function PlayerHistory({ players, years, pool }: {
  players: History[];
  /** Drafts that have happened, oldest first. */
  years: { year: number; label: string }[];
  pool: number;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const results = q.length < 2 ? null : players
    .filter(h => h.names.some(n => n.toLowerCase().includes(q)))
    .sort((a, b) => b.seasons.length - a.seasons.length || a.avgPick - b.avgPick)
    .slice(0, MAX_RESULTS);
  const regulars = players.filter(h => h.seasons.length === years.length);

  return (
    <div className="space-y-4">
      <div className="flex h-12 max-w-[480px] items-center gap-2.5 rounded-lg border border-border-strong bg-surface px-3.5">
        <input
          type="search" value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search a player" aria-label="Search a player"
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground placeholder:text-secondary focus:outline-none"
        />
      </div>

      {results === null ? (
        <Regulars players={regulars} years={years} pool={pool} />
      ) : results.length === 0 ? (
        <p className="sheet max-w-[480px] px-3.5 py-6 text-[14px] text-foreground">No drafted player matches “{query}”.</p>
      ) : (
        results.map(h => <Card key={h.playerId} h={h} pool={pool} />)
      )}
    </div>
  );
}
