'use client';

import { useState } from 'react';
import { draftTeams, pickValue, toneOf } from '@/lib/draft-view';
import { canonicalOwner } from '@/lib/owners';
import type { DraftBoardData, DraftPick } from '@/lib/types';
import NbaLogo from '../NbaLogo';
import { moveOf } from './DraftSummary';
import { Chip, Face, Legend, OwnerPic, TONE, places } from './parts';

function footNote(data: DraftBoardData) {
  const basis = data.hasStats ? 'by total fantasy points' : "by ESPN's projected fantasy points";
  return `Places are counted among all NBA players, not only the drafted ones, ${basis}. A player who did not play, or is below number ${data.poolSize}, counts as ${data.poolSize + 1}.${data.inProgress ? ' The season is still running, so missed games make a good player look bad for now.' : ''}`;
}

const Foot = ({ data }: { data: DraftBoardData }) => (
  <p className="border-t border-border px-3.5 py-3 text-[13px] leading-normal text-secondary">{footNote(data)}</p>
);

function example(data: DraftBoardData) {
  const p = data.picks.find(x => (pickValue(data, x) ?? 0) > 0 && x.round > 3);
  if (!p) return null;
  const to = (data.hasStats ? p.actualRank : p.projRank) as number;
  const when = data.hasStats ? (data.inProgress ? 'now number' : 'finished number') : 'projected number';
  return `#${p.overallPick} → #${to} means: picked at ${p.overallPick}, ${when} ${to} in the NBA. That is ${places(pickValue(data, p))}.`;
}

function Toggle({ options, value, onChange, className = '' }: {
  options: string[]; value: number; onChange: (i: number) => void; className?: string;
}) {
  return (
    <span className={`flex overflow-hidden rounded-md border ${className}`} role="group" aria-label="View">
      {options.map((o, i) => (
        <button
          key={o} type="button" aria-pressed={i === value} onClick={() => onChange(i)}
          className={`flex-1 px-4 py-1.5 text-[14px] font-semibold ${i === value ? 'bg-hot text-on-pic' : 'bg-surface text-foreground'}`}
        >
          {o}
        </button>
      ))}
    </span>
  );
}

function PickRow({ data, pick, owner }: { data: DraftBoardData; pick: DraftPick; owner?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 border-t border-border px-3.5 py-2">
      <Face playerId={pick.playerId} name={pick.playerName} />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-semibold leading-tight text-foreground">{pick.playerName}</span>
        <span className="block text-[13px] leading-snug text-foreground-tertiary">
          {moveOf(data, pick)}{owner && `, ${canonicalOwner(pick.ownerName)}`}
        </span>
      </span>
      <Chip value={pickValue(data, pick)} />
    </div>
  );
}

const byRound = (data: DraftBoardData) =>
  Array.from({ length: data.rounds }, (_, i) => i + 1)
    .map(round => ({ round, picks: data.picks.filter(p => p.round === round).sort((a, b) => a.overallPick - b.overallPick) }));

function Board({ data }: { data: DraftBoardData }) {
  const columns = [...data.teams].sort((a, b) => a.draftSlot - b.draftSlot);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1120px] table-fixed border-collapse">
        <thead>
          <tr className="bg-surface-secondary">
            <th className="w-12 border-t border-border text-[13px] font-semibold text-foreground-strong">Round</th>
            {columns.map(t => (
              <th key={t.teamId} className="border-l border-t border-border p-2 text-left align-top">
                <OwnerPic owner={canonicalOwner(t.ownerName)} />
                <span className="mt-1 block text-[13px] font-semibold leading-tight text-foreground">{canonicalOwner(t.ownerName)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {byRound(data).map(({ round, picks }) => (
            <tr key={round}>
              <td className="border-t border-border text-center text-[15px] font-semibold text-foreground">{round}</td>
              {columns.map(t => {
                const p = picks.find(x => x.teamId === t.teamId);
                if (!p) return <td key={t.teamId} className="border-l border-t border-border" />;
                const value = pickValue(data, p);
                return (
                  <td key={t.teamId} className={`border-l border-t border-border px-1.5 py-2 align-top ${TONE[toneOf(value)]}`}>
                    <span className="flex items-center justify-between gap-1">
                      <Face playerId={p.playerId} name={p.playerName} size={32} />
                      <span className="text-[16px] font-bold tabular-nums">{places(value)}</span>
                    </span>
                    <span className="mt-1.5 block min-h-[2.5em] break-words text-[13px] font-semibold leading-tight">{p.playerName}</span>
                    <span className="block text-[13px] leading-snug tabular-nums">{moveOf(data, p)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List({ data }: { data: DraftBoardData }) {
  return (
    <>
      {byRound(data).map(({ round, picks }) => (
        <div key={round}>
          <h3 className="border-t border-border bg-surface-secondary px-3.5 py-2.5 text-[14px] font-bold text-foreground">Round {round}</h3>
          {picks.map(p => (
            <div key={p.overallPick} className="grid grid-cols-[36px_minmax(0,1fr)_200px_200px_64px] items-center gap-3.5 border-t border-border px-3.5 py-1.5 text-[14px]">
              <Face playerId={p.playerId} name={p.playerName} />
              <span className="min-w-0">
                <span className="block font-semibold leading-tight text-foreground">{p.playerName}</span>
                <span className="block text-[13px] text-foreground-tertiary">
                  {p.position}, <NbaLogo team={p.proTeam} size={12} className="mr-0.5 -mt-0.5" />{p.proTeam}
                </span>
              </span>
              <span className="flex min-w-0 items-center gap-2 text-foreground">
                <OwnerPic owner={canonicalOwner(p.ownerName)} size={26} />{canonicalOwner(p.ownerName)}
              </span>
              <span className="tabular-nums text-foreground">{moveOf(data, p)}</span>
              <Chip value={pickValue(data, p)} />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

export default function DraftPicks({ data }: { data: DraftBoardData }) {
  const teams = draftTeams(data);
  const [wide, setWide] = useState(0);     // desktop: Board | List
  const [narrow, setNarrow] = useState(0); // phone: By team | By round
  const [openTeam, setOpenTeam] = useState<number | null>(teams[0]?.teamId ?? null);
  const [openRounds, setOpenRounds] = useState<number[]>([1]);
  const title = `All ${data.picks.length} picks`;
  const say = example(data);

  return (
    <>
      {/* Desktop */}
      <section className="sheet hidden lg:block">
        <div className="sheet-head">
          <h2>{title}</h2>
          <Toggle options={['Board', 'List']} value={wide} onChange={setWide} className="border-panel-border" />
        </div>
        {say && <p className="px-3.5 py-2.5 text-[14px] text-foreground-strong">{say}</p>}
        <Legend />
        {wide === 0 ? <Board data={data} /> : <List data={data} />}
        <Foot data={data} />
      </section>

      {/* Phone and tablet */}
      <div className="space-y-4 lg:hidden">
        <Toggle options={['By team', 'By round']} value={narrow} onChange={setNarrow} className="border-border-strong" />

        {narrow === 0 ? (
          <section className="sheet">
            <h2 className="sheet-head">Who drafted best</h2>
            <p className="px-3.5 py-2.5 text-[14px] leading-normal text-foreground-strong">
              Places gained or lost, compared with a normal pick in the same round (rounds 1–10). Tap a team to see its picks. {say}
            </p>
            {teams.map((t, i) => {
              const open = openTeam === t.teamId;
              return (
                <div key={t.teamId}>
                  <button
                    type="button" aria-expanded={open} onClick={() => setOpenTeam(open ? null : t.teamId)}
                    className={`flex min-h-[54px] w-full items-center gap-2.5 border-t border-border px-3.5 py-2 text-left ${open ? 'bg-surface-secondary' : ''}`}
                  >
                    <span className="w-5 text-[15px] font-semibold text-foreground-tertiary">{i + 1}</span>
                    <OwnerPic owner={t.owner} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-tight text-foreground">{t.owner}</span>
                      <span className="block break-words text-[13px] leading-snug text-foreground-tertiary">{t.teamName}</span>
                    </span>
                    <span className="text-[17px] font-bold tabular-nums text-foreground">{places(t.score)}</span>
                    <span aria-hidden className="text-secondary">{open ? '▴' : '▾'}</span>
                  </button>
                  {open && (
                    <>
                      <Legend className="border-t border-border pt-3" />
                      {t.picks.map(p => <PickRow key={p.overallPick} data={data} pick={p} />)}
                    </>
                  )}
                </div>
              );
            })}
            <Foot data={data} />
          </section>
        ) : (
          <section className="sheet">
            <h2 className="sheet-head">{title}</h2>
            {say && <p className="px-3.5 py-2.5 text-[14px] leading-normal text-foreground-strong">{say}</p>}
            <Legend />
            {byRound(data).map(({ round, picks }) => {
              const open = openRounds.includes(round);
              return (
                <div key={round}>
                  <button
                    type="button" aria-expanded={open}
                    onClick={() => setOpenRounds(open ? openRounds.filter(r => r !== round) : [...openRounds, round])}
                    className="flex w-full justify-between border-t border-border bg-surface-secondary px-3.5 py-3 text-[14px] font-bold text-foreground"
                  >
                    Round {round}<span className="font-medium underline">{open ? 'Close' : 'Open'}</span>
                  </button>
                  {open && picks.map(p => <PickRow key={p.overallPick} data={data} pick={p} owner />)}
                </div>
              );
            })}
            <Foot data={data} />
          </section>
        )}
      </div>
    </>
  );
}
