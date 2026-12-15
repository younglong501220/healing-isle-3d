import type { WeatherMode } from '../zones/farm/types';
import {
  CROPS,
  GUEST_ORDER,
  MANSION_STAGES,
  WEATHER_CYCLE,
  WEATHER_SPECS,
  type CropId,
  type GameHudState,
} from '../zones/farm/types';
import type { PastoralEngine } from '../zones/farm/PastoralEngine';
import { ActionButton, StatChip } from './ActionButton';

const CROP_ICONS: Record<CropId, string> = { cabbage: '🥬', pumpkin: '🎃', lingzhi: '🍄' };

interface Props {
  hud: GameHudState | null;
  coins: number;
  engine: PastoralEngine | null;
  onWeather?: (w: WeatherMode) => void;
}

export function FarmPanel({ hud, coins, engine, onWeather }: Props) {
  if (!hud || !engine) return null;
  const stage = MANSION_STAGES[hud.mansionStage];
  const nextGuest = GUEST_ORDER.find((g) => !hud.guests[g.id]) ?? null;
  const chickenMax = hud.chickenCount >= hud.maxChickens;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatChip>🥚 雞蛋 {hud.food}</StatChip>
        <StatChip>🧺 收成的白菜、南瓜、香菇和雞蛋會送到島上的食材箱</StatChip>
        <StatChip>✨ 繁榮度 {hud.prosperity}</StatChip>
        <StatChip>🏡 {stage.name}</StatChip>
        <StatChip>🐔 {hud.chickenCount}/{hud.maxChickens}</StatChip>
        <span className="inline-flex items-center gap-0.5 rounded-full border border-[#c9a673] bg-[#fffdf5]/95 p-0.5">
          {WEATHER_CYCLE.map((w) => (
            <button
              key={w}
              type="button"
              title={WEATHER_SPECS[w].effect}
              onClick={() => (onWeather ? onWeather(w) : engine.setWeather(w))}
              className={`min-h-[26px] rounded-full px-2 text-[11px] font-bold whitespace-nowrap ${
                hud.weather === w ? 'bg-[#5a3e2b] text-[#fffdf5]' : 'text-[#5a3e2b]'
              }`}
            >
              {WEATHER_SPECS[w].shortLabel}
            </button>
          ))}
        </span>
      </div>
      <div className="scroll-thin flex gap-2 overflow-x-auto px-0.5 pt-2.5 pb-1">
        {(Object.keys(CROPS) as CropId[]).map((id) => (
          <ActionButton
            key={id}
            emoji={CROP_ICONS[id]}
            title={CROPS[id].name}
            sub={`收成 💰${CROPS[id].rewardCoins}`}
            tone="mint"
            active={hud.selectedCrop === id}
            price={`種子 💰 ${CROPS[id].cost}`}
            onClick={() => engine.setSelectedCrop(id)}
          />
        ))}
        <ActionButton emoji="🌱" title="播種／收成" sub="照料所有田地" tone="red" onClick={() => engine.farmAll()} />
        <ActionButton
          emoji="🐔"
          title="買小雞"
          sub={chickenMax ? '雞舍已滿' : `${hud.chickenCount}/${hud.maxChickens}`}
          tone="peach"
          price={chickenMax ? '已滿' : `💰 ${hud.nextChickenCost}`}
          disabled={chickenMax || coins < hud.nextChickenCost}
          onClick={() => engine.buyChicken()}
        />
        <ActionButton
          emoji="🏮"
          title="邀請客人"
          sub={nextGuest ? nextGuest.role.split('·')[0].trim() : '都到齊了'}
          tone="pink"
          price={nextGuest ? `💰 ${nextGuest.cost}` : '已滿'}
          disabled={!nextGuest || coins < nextGuest.cost}
          onClick={() => engine.inviteNextGuest()}
        />
        <ActionButton
          emoji="🏡"
          title="擴建宅院"
          sub={stage.nextCost ? stage.nextName : '已是最高級'}
          tone="gold"
          price={stage.nextCost ? `💰 ${stage.nextCost}` : 'MAX'}
          disabled={!stage.nextCost || coins < stage.nextCost}
          onClick={() => engine.upgradeMansion()}
        />
      </div>
    </div>
  );
}
