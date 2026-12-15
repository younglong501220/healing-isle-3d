import type { HudSnapshot } from '../zones/onsen/types';
import { FACILITY_COSTS, MAINTENANCE_COSTS } from '../zones/onsen/types';
import type { OnsenEngine } from '../zones/onsen/OnsenEngine';
import { ActionButton, StatChip, type Tone } from './ActionButton';

interface Props {
  hud: HudSnapshot | null;
  coins: number;
  engine: OnsenEngine | null;
}

export function OnsenPanel({ hud, coins, engine }: Props) {
  if (!hud || !engine) return null;
  const waterLow = hud.waterCleanliness < 45;
  const tidyLow = hud.tidiness < 45;

  const facility = (
    key: 'yuzu' | 'tea' | 'chair',
    emoji: string,
    title: string,
    sub: string,
    level: number,
    tone: Tone,
    onClick: () => void,
  ) => {
    const isMax = level >= hud.maxFacilityLevel;
    const cost = isMax ? 0 : FACILITY_COSTS[key][level];
    return (
      <ActionButton
        key={key}
        emoji={emoji}
        title={title}
        sub={sub}
        tone={tone}
        badge={isMax ? 'MAX' : `Lv.${level}`}
        price={isMax ? '已達最高級' : `💰 ${cost}`}
        disabled={isMax || coins < cost}
        onClick={onClick}
      />
    );
  };

  const staffMax = hud.staffLevel >= hud.maxStaffLevel;
  const staffCost = staffMax ? 0 : MAINTENANCE_COSTS.staffUpgrade[hud.staffLevel];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatChip>⭐ 評價 {hud.stars.toFixed(1)}</StatChip>
        <StatChip>🐾 客人 {hud.guestCount}/{hud.maxGuests}</StatChip>
        <StatChip>
          <span className={waterLow ? 'text-[#d9482b]' : ''}>💧 水質 {hud.waterCleanliness}%</span>
        </StatChip>
        <StatChip>
          <span className={tidyLow ? 'text-[#d9482b]' : ''}>🍂 整潔 {hud.tidiness}%</span>
        </StatChip>
        <StatChip>🧾 維護費 {hud.upkeepCost}（{Math.ceil(hud.upkeepSecondsLeft)} 秒後）</StatChip>
        <StatChip>🍡 點心賣出 {hud.snacksSold}</StatChip>
        {hud.isStackingBonus && <StatChip>🐹 疊疊樂加成中</StatChip>}
        {hud.yuzuFeverTimer > 0 && <StatChip>🍊 柚子祭 {Math.ceil(hud.yuzuFeverTimer)} 秒</StatChip>}
      </div>
      <div className="scroll-thin flex gap-2 overflow-x-auto px-0.5 pt-2.5 pb-1">
        {facility('yuzu', '🍊', '柚子溫泉', '泡湯收益 +50%', hud.yuzuLevel, 'peach', () => engine.buildYuzu())}
        {facility('tea', '🍡', '糰子茶攤', '自動多收小費', hud.teaLevel, 'mint', () => engine.buildTea())}
        {facility('chair', '💆', '按摩椅', '休憩加碼、評價提升', hud.chairLevel, 'pink', () => engine.buildChair())}
        <ActionButton
          emoji="✨"
          title="柚子祭典"
          sub="10 秒愛心加速"
          tone="gold"
          price={hud.yuzuCooldown > 0 ? `冷卻 ${Math.ceil(hud.yuzuCooldown)} 秒` : '免費'}
          disabled={hud.yuzuCooldown > 0}
          onClick={() => engine.triggerYuzuFever()}
        />
        <ActionButton
          emoji="💧"
          title="換溫泉水"
          sub={`目前 ${hud.waterCleanliness}%`}
          tone="sky"
          price={hud.isChangingWater ? '換水中…' : `💰 ${MAINTENANCE_COSTS.changeWater}`}
          disabled={hud.isChangingWater || coins < MAINTENANCE_COSTS.changeWater}
          onClick={() => engine.changeWater()}
        />
        <ActionButton
          emoji="🧹"
          title="打掃庭園"
          sub={`目前 ${hud.tidiness}%`}
          tone="cream"
          price={`💰 ${MAINTENANCE_COSTS.tidyCourtyard}`}
          disabled={coins < MAINTENANCE_COSTS.tidyCourtyard}
          onClick={() => engine.tidyCourtyard()}
        />
        <ActionButton
          emoji="🧑‍🔧"
          title="管理員升級"
          sub="打掃換水更快"
          tone="cream"
          badge={staffMax ? 'MAX' : `Lv.${hud.staffLevel}`}
          price={staffMax ? '已達最高級' : `💰 ${staffCost}`}
          disabled={staffMax || coins < staffCost}
          onClick={() => engine.upgradeStaff()}
        />
      </div>
    </div>
  );
}
