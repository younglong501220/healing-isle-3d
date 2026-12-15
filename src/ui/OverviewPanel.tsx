import type { ZoneId } from '../island/host';
import { DECOR_DEFS, type DecorHud, type DecorId } from '../island/decor';
import type { IslandEngine } from '../island/IslandEngine';
import { ActionButton } from './ActionButton';

const ZONES: { id: ZoneId; emoji: string; name: string; desc: string }[] = [
  { id: 'onsen', emoji: '♨️', name: '溫泉谷', desc: '水豚和雪猴來泡湯，蓋設施多賺小費' },
  { id: 'cafe', emoji: '☕', name: '海景咖啡吧', desc: '種番茄草莓小麥，做料理端給客人' },
  { id: 'farm', emoji: '🌾', name: '田園宅院', desc: '播種收成、養雞撿蛋、擴建宅院' },
];

interface Props {
  onGo: (id: ZoneId) => void;
  visitors: number;
  toursDone: number;
  coins: number;
  decor: DecorHud | null;
  engine: IslandEngine | null;
}

export function OverviewPanel({ onGo, visitors, toursDone, coins, decor, engine }: Props) {
  const shopOpen = decor?.mode ?? false;
  const tabClass = (on: boolean) =>
    `min-h-[38px] rounded-xl border-2 px-3 text-[13px] font-extrabold whitespace-nowrap ${
      on ? 'border-[#5a3e2b] bg-[#ffe08a] text-[#5a3e2b]' : 'border-[#c9a673] bg-[#fffdf5] text-[#785842]'
    }`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1.5 px-0.5">
        <button type="button" data-testid="tab-zones" className={tabClass(!shopOpen)} onClick={() => engine?.setDecorMode(false)}>
          🗺️ 島上區域
        </button>
        <button type="button" data-testid="tab-decor" className={tabClass(shopOpen)} onClick={() => engine?.setDecorMode(true)}>
          🛋️ 裝潢商店
        </button>
      </div>

      {!shopOpen && (
        <>
          <p className="m-0 px-1 text-[12px] font-bold text-[#785842]">
            三個區域共用同一個錢包。點下面的區域，或直接點島上的區域前往。🎒 島上遊客 {visitors} 位，已有 {toursDone} 位逛完全島。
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
        </>
      )}

      {shopOpen && decor && (
        <>
          <p className="m-0 px-1 text-[12px] leading-snug font-bold text-[#785842]">
            ✨ 島嶼魅力 {decor.charm}（空位 {decor.freeSlots}/{decor.totalSlots}）。選一個裝潢，再點廣場上的黃色光圈擺放；點藍色光圈可以收起來。魅力越高，遊客越多、小費越多。
          </p>
          <div className="scroll-thin flex gap-2 overflow-x-auto px-0.5 pt-2 pb-1">
            {DECOR_DEFS.map((d) => {
              const owned = decor.owned[d.id];
              const free = owned - decor.placed[d.id];
              const selected = decor.selected === d.id;
              const pick = (id: DecorId) => engine?.selectDecor(selected ? null : id);
              return (
                <div key={d.id} className="flex shrink-0 flex-col gap-1">
                  <ActionButton
                    testId={`decor-${d.id}`}
                    emoji={d.emoji}
                    title={d.name}
                    sub={owned > 0 ? `擁有 ${owned}・可擺 ${free}` : d.desc}
                    price={free > 0 ? (selected ? '✔ 已選擇' : '點我選擇') : `💰 ${d.price}`}
                    badge={d.special ? `特別裝潢・魅力 +${d.charm}` : `魅力 +${d.charm}`}
                    tone={d.special ? 'gold' : selected ? 'mint' : 'cream'}
                    active={selected}
                    disabled={free <= 0 && coins < d.price}
                    onClick={() => (free > 0 ? pick(d.id) : engine?.buyDecor(d.id))}
                  />
                  {owned > 0 && (
                    <button
                      type="button"
                      data-testid={`decor-buy-${d.id}`}
                      disabled={coins < d.price}
                      onClick={() => engine?.buyDecor(d.id)}
                      className="min-h-[34px] rounded-xl border-2 border-[#c9a673] bg-[#fffdf5] px-2 text-[12px] font-bold text-[#785842] disabled:opacity-50"
                    >
                      ＋再買一個 💰{d.price}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
