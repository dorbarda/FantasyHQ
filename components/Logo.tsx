import Image from 'next/image';

/**
 * Hoop mark plus the "Fantasy HQ" name. `onPanel` is for the always-dark
 * sidebar and top bar; otherwise the mark follows the page theme.
 */
export default function Logo({ size = 40, onPanel = false }: { size?: number; onPanel?: boolean }) {
  const mark = (src: string, className = '') => (
    <Image src={src} alt="" width={size} height={size} className={`object-contain ${className}`} priority />
  );
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      {onPanel ? (
        mark('/logo-mark-light.png')
      ) : (
        <>
          {mark('/logo-mark.png', 'nba-logo-light')}
          {mark('/logo-mark-light.png', 'nba-logo-dark')}
        </>
      )}
      <span
        className={`font-bold tracking-tight ${onPanel ? 'text-panel-text-strong' : 'text-foreground'}`}
        style={{ fontSize: Math.round(size * 0.48) }}
      >
        Fantasy HQ
      </span>
    </span>
  );
}
