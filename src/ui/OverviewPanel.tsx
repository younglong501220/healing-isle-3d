import type { ZoneId } from '../island/host';

const ZONES: { id: ZoneId; emoji: string; name: string; desc: string }[] = [
  { id: 'onsen', emoji: '♨️', name: '溫泉谷', desc: '水豚和雪猴來泡湯，蓋設施多賺小費' },
  { id: 'cafe', emoji: '☕', name: '海景咖啡吧', desc: '種番茄草莓小麥，做料理端給客人' },
  { id: 'farm', emoji: '🌾', name: '田園宅院', desc: '播種收成、養雞撿蛋、擴建宅院' },
];

export function OverviewPanel({ onGo, visitors, toursDone }: { onGo: (id: ZoneId) => void; visitors: number; toursDone: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="m-0 px-1 text-[12px] font-bold text-[#785842]">
        三個區域共用同一個錢包。點下面的區域，或直接點島上的區域前往。
      </p>
      <p className="m-0 px-1 text-[12px] font-bold text-[#785842]">
        🎒 島上遊客 {visitors} 位，會走過三座橋逛每一區消費。已有 {toursDone} 位逛完全島。
      </p>
      <div className="scroll-thin flex gap-2 overflow-x-auto px-0.5 pt-1 pb-1">
        {ZONES.map((z) => (
          <button
            key={z.id}
            type="button"
            data-testid={`go-${z.id}`}
            onClick={() => onGo(z.id)}
            className="flex min-h-[64px] min-w-[150px] shrink-0 flex-col items-start justify-center gap-0.5 rounded-2xl border-[2.5px] border-[#5a3e2b] bg-[#fffdf5] px-3 py-1.5 text-left text-[#5a3e2b] shadow-[0_3px_0_#bfa58e] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <span className="text-[14px] font-extrabold whitespace-nowrap">
              {z.emoji} {z.name} →
            </span>
            <span className="max-w-[190px] text-[11px] leading-snug font-bold text-[#785842]">{z.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
