import Portrait, { type Tone } from '../Portrait';

export function Sheet({ id, title, say, foot, children }: {
  id?: string; title: string; say?: string; foot?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section id={id} className="sheet min-w-0 scroll-mt-20">
      <h2 className="sheet-head">{title}</h2>
      {say && <p className="px-3.5 py-2.5 text-[14px] leading-normal text-foreground-strong">{say}</p>}
      {children}
      {foot && <p className="border-t border-border px-3.5 py-3 text-[13px] leading-normal text-foreground-secondary">{foot}</p>}
    </section>
  );
}

export function Who({ teamName, ownerName, tone }: { teamName: string; ownerName: string; tone?: Tone }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-left">
      <Portrait teamName={teamName} ownerName={ownerName} tone={tone} />
      <span className="min-w-0">
        <span className="block break-words text-[15px] font-semibold leading-tight text-foreground">{ownerName}</span>
        <span className="block break-words text-[13px] leading-snug text-foreground-tertiary">{teamName}</span>
      </span>
    </span>
  );
}

export const whole = (n: number) => Math.round(n).toLocaleString('en-US');

/** "+2.1", "−0.4" or "0.0" (never "−0.0"). */
export function signed(n: number): string {
  const digits = Math.abs(n).toFixed(1);
  if (Number(digits) === 0) return '0.0';
  return `${n > 0 ? '+' : '−'}${digits}`;
}
