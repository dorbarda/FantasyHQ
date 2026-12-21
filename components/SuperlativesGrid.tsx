import { Superlative } from '@/lib/types';
import { StickerPic, type Tone } from './Portrait';

/** Records nobody wants are cold; a tie is neutral. */
const tone = (label: string): Tone =>
  /lowest|worst/i.test(label) ? 'cold' : /closest/i.test(label) ? 'neutral' : 'hot';

export default function SuperlativesGrid({ superlatives, teams }: { superlatives: Superlative[]; teams: Record<string, string> }) {
  return (
    <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {superlatives.map((s) => (
        <li key={s.label} className="sticker">
          <StickerPic teamName={teams[s.ownerName] ?? s.teamName} ownerName={s.ownerName} tone={tone(s.label)} height={112}>
            <p className="absolute left-2 top-2 text-[18px] sm:text-[20px] font-black leading-tight">{s.value}</p>
          </StickerPic>
          <p className="mt-2 px-0.5 text-[12px] font-medium text-secondary">{s.label}</p>
          <p className="px-0.5 text-[14px] font-bold leading-tight text-foreground">{s.teamName}</p>
          <p className="px-0.5 text-[12px] text-secondary">{s.ownerName}</p>
          <p className="px-0.5 text-[12px] text-secondary">{s.context}</p>
        </li>
      ))}
    </ul>
  );
}
