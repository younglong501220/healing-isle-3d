import type { ReactNode } from 'react';

export type Tone = 'cream' | 'mint' | 'peach' | 'pink' | 'sky' | 'gold' | 'red';

const TONES: Record<Tone, string> = {
  cream: 'bg-[#fffdf5]',
  mint: 'bg-[#dcf4ce]',
  peach: 'bg-[#fff2b2]',
  pink: 'bg-[#ffe0ea]',
  sky: 'bg-[#dbf1ff]',
  gold: 'bg-gradient-to-b from-[#ffe08a] to-[#f5b942]',
  red: 'bg-gradient-to-b from-[#ff8f7a] to-[#e8604c] text-white',
};

interface Props {
  emoji: string;
  title: string;
  sub?: ReactNode;
  price?: ReactNode;
  badge?: string;
  tone?: Tone;
  disabled?: boolean;
  active?: boolean;
  onClick: () => void;
  testId?: string;
}

/** 底部操作列共用的大按鈕（手機上也夠大好按） */
export function ActionButton({ emoji, title, sub, price, badge, tone = 'cream', disabled, active, onClick, testId }: Props) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      className={`relative flex min-h-[64px] min-w-[118px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border-[2.5px] px-3 py-1.5 text-[#5a3e2b] shadow-[0_3px_0_#bfa58e] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_#bfa58e] disabled:cursor-not-allowed disabled:opacity-60 disabled:grayscale-[0.35] disabled:hover:translate-y-0 ${
        active ? 'border-[#e8604c] ring-2 ring-[#ffb3a5]' : 'border-[#5a3e2b]'
      } ${TONES[tone]}`}
    >
      {badge && (
        <span className="absolute -top-2 right-1.5 rounded-md bg-[#5a3e2b] px-1.5 py-[1px] text-[10px] font-extrabold text-[#fffdf5] tabular-nums">
          {badge}
        </span>
      )}
      <span className="flex items-center gap-1 text-[13px] font-extrabold whitespace-nowrap">
        <span aria-hidden="true">{emoji}</span>
        <span>{title}</span>
      </span>
      {sub && <span className="text-[10.5px] font-bold whitespace-nowrap opacity-80">{sub}</span>}
      {price !== undefined && (
        <span className="rounded-lg border-2 border-[#5a3e2b] bg-[#fffdf5] px-2 text-[11px] font-black whitespace-nowrap text-[#d96b27] tabular-nums">
          {price}
        </span>
      )}
    </button>
  );
}

export function StatChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#c9a673] bg-[#fffdf5]/95 px-2.5 py-0.5 text-[11.5px] font-bold whitespace-nowrap text-[#5a3e2b] tabular-nums">
      {children}
    </span>
  );
}
