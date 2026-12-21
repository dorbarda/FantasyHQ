import Image from 'next/image';
import { teamLogoSrc } from '@/lib/team-logos';
import OwnerAvatar from './OwnerAvatar';

export type Tone = 'hot' | 'cold' | 'neutral';

export const TONE_BG: Record<Tone, string> = { hot: 'bg-hot', cold: 'bg-cold', neutral: 'bg-neutral-pic' };

/** Small square portrait for dense lists. Falls back to initials. */
export default function Portrait({
  teamName, ownerName, tone = 'neutral', size = 34,
}: { teamName: string; ownerName: string; tone?: Tone; size?: number }) {
  const src = teamLogoSrc(teamName);
  if (!src) return <OwnerAvatar ownerName={ownerName} teamName={teamName} size={size} />;
  return (
    <span className={`block shrink-0 overflow-hidden rounded ${TONE_BG[tone]}`} style={{ width: size, height: size }}>
      <Image src={src} alt="" width={size * 2} height={size * 2} className="w-full h-full object-cover object-top" />
    </span>
  );
}

/** The picture panel of a sticker; children sit on top of the colour. */
export function StickerPic({
  teamName, ownerName, tone = 'neutral', height = 122, centered = false, children,
}: {
  teamName: string; ownerName: string; tone?: Tone; height?: number; centered?: boolean; children?: React.ReactNode;
}) {
  const src = teamLogoSrc(teamName);
  return (
    <div className={`relative overflow-hidden rounded-[3px] text-on-pic ${TONE_BG[tone]}`} style={{ height }}>
      {src ? (
        <Image
          src={src} alt="" width={height * 2} height={height * 2}
          className={`absolute bottom-0 object-contain object-bottom ${centered ? 'left-1/2 -translate-x-1/2' : '-right-3'}`}
          style={{ height: height * 0.84, width: height * 0.84 }}
        />
      ) : (
        <span className="absolute right-3 bottom-3">
          <OwnerAvatar ownerName={ownerName} teamName={teamName} size={Math.round(height * 0.5)} />
        </span>
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
