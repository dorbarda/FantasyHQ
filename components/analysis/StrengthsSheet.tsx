import { formatProfileValue, PROFILE_KEYS, type CategoryProfile, type ProfileKey } from '@/lib/category-profile';
import { Sheet, Who } from './shared';

const NAMES: Record<ProfileKey, [long: string, short: string]> = {
  fgPct: ['FG%', 'FG%'], ftPct: ['FT%', 'FT%'], reb: ['Rebounds', 'Reb'], ast: ['Assists', 'Ast'],
  stocks: ['Steals + blocks', 'Stl+blk'], pts: ['Points', 'Pts'], to: ['Turnovers', 'TO'],
};

const shade = (rank: number) => (rank === 1 ? 'bg-heat-4' : rank <= 3 ? 'bg-heat-2' : rank <= 5 ? 'bg-heat-1' : '');
const nth = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

/** `order` lists team ids in the order to show them; teams not in it go last. */
export default function StrengthsSheet({ profile, order }: { profile: CategoryProfile; order: string[] }) {
  const at = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  const teams = [...profile.teams].sort((a, b) => at(a.teamId) - at(b.teamId));
  return (
    <Sheet
      id="strengths"
      title="What each team is good at"
      say="Place in the league for each category, with the season number. Darker = better."
      foot="Turnovers (TO): fewer is better."
    >
      <p className="flex flex-wrap gap-x-4 gap-y-1 px-3.5 pb-2.5 text-[13px] text-foreground-secondary">
        {[['bg-heat-4', '1st'], ['bg-heat-2', '2nd–3rd'], ['bg-heat-1', '4th–5th'], ['', '6th and lower']].map(([bg, label]) => (
          <span key={label} className="flex items-center gap-1.5"><span className={`h-3 w-4 rounded-sm border border-border-strong ${bg}`} />{label}</span>
        ))}
      </p>

      <div className="hidden lg:block">
        <table className="w-full table-fixed border-collapse tabular-nums">
          <thead>
            <tr className="bg-surface-secondary text-[13px] text-foreground-strong">
              <th className="w-[22%] px-3 py-2 text-left font-semibold">Team</th>
              {PROFILE_KEYS.map(k => <th key={k} className="border-l border-border px-1 py-2 font-semibold">{NAMES[k][0]}</th>)}
            </tr>
          </thead>
          <tbody>
            {teams.map(t => (
              <tr key={t.teamId} className="border-t border-border">
                <td className="px-3 py-1.5"><Who teamName={t.teamName} ownerName={t.ownerName} /></td>
                {PROFILE_KEYS.map(k => (
                  <td key={k} className={`border-l border-border px-1 text-center ${shade(t.stats[k].rank)}`}>
                    <b className="text-[15px]">{nth(t.stats[k].rank)}</b>{' '}
                    <span className="text-[13px] text-foreground-secondary">{formatProfileValue(k, t.stats[k].value)}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden tabular-nums">
        {teams.map(t => (
          <div key={t.teamId} className="border-t border-border px-2.5 py-2.5">
            <Who teamName={t.teamName} ownerName={t.ownerName} />
            <dl className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-7">
              {PROFILE_KEYS.map(k => (
                <div key={k} className={`rounded py-1 text-center ${shade(t.stats[k].rank)}`}>
                  <dt className="text-[12px] text-foreground-secondary">{NAMES[k][1]}</dt>
                  <dd className="text-[15px] font-bold leading-tight">{nth(t.stats[k].rank)}</dd>
                  <dd className="text-[12px] text-foreground-secondary">{formatProfileValue(k, t.stats[k].value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
