import { useState } from 'react';
import {
  ACHIEVEMENT_DEFS,
  CROPS,
  RECIPES,
  UPGRADE_DEFS,
  type CropId,
  type GameSnapshot,
  type RecipeId,
} from '../zones/cafe/constants';
import type { DreamIslandEngine } from '../zones/cafe/DreamIslandEngine';
import { ActionButton, StatChip } from './ActionButton';
import { PANTRY_META, type PantryId } from '../island/host';

interface Props {
  hud: GameSnapshot | null;
  coins: number;
  engine: DreamIslandEngine | null;
  pantry: Record<PantryId, number>;
}

type Tab = 'garden' | 'kitchen' | 'upgrades';

export function CafePanel({ hud, coins, engine, pantry }: Props) {
  const [tab, setTab] = useState<Tab>('kitchen');
  const [showAchievements, setShowAchievements] = useState(false);
  if (!hud || !engine) return null;

  const unlockedCount = ACHIEVEMENT_DEFS.filter((a) => hud.unlockedAchievements[a.id]).length;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatChip>⭐ 評價 {hud.stars.toFixed(1)}</StatChip>
        {(Object.keys(CROPS) as CropId[]).map((id) => (
          <StatChip key={id}>
            {CROPS[id].emoji} {hud.inventory[id]}
          </StatChip>
        ))}
        <StatChip>
          🍽️ 出餐台 {hud.totalReadyDishes}/{hud.maxCounterDishes}
        </StatChip>
        <button
          type="button"
          onClick={() => setShowAchievements(true)}
          className="rounded-full border border-[#c9a673] bg-[#fff4c2] px-2.5 py-0.5 text-[11.5px] font-bold text-[#5a3e2b]"
        >
          🏆 成就 {unlockedCount}/{ACHIEVEMENT_DEFS.length}
        </button>
      </div>

      <div className="flex gap-1">
        {(
          [
            ['garden', '🌱 菜園'],
            ['kitchen', '🍳 廚房'],
            ['upgrades', '🛠️ 擴建'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[34px] rounded-full px-3.5 text-[12.5px] font-extrabold transition ${
              tab === id ? 'bg-[#5a3e2b] text-[#fffdf5]' : 'bg-[#fffdf5]/90 text-[#5a3e2b]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="scroll-thin flex gap-2 overflow-x-auto px-0.5 pt-2.5 pb-1">
        {tab === 'garden' && (
          <>
            {(Object.keys(CROPS) as CropId[]).map((id) => (
              <ActionButton
                key={id}
                emoji={CROPS[id].emoji}
                title={CROPS[id].name}
                sub={`${CROPS[id].growTime} 秒成熟`}
                tone="mint"
                active={hud.selectedCrop === id}
                onClick={() => engine.selectCrop(id)}
              />
            ))}
            <ActionButton emoji="🌱" title="空地全種" sub="種下選好的作物" tone="sky" onClick={() => engine.plantAllEmpty()} />
            <ActionButton
              emoji="🧺"
              title="全部採收"
              sub={`可採 ${hud.readyCropCount} 株`}
              tone="gold"
              disabled={hud.readyCropCount === 0}
              onClick={() => engine.harvestAllReady()}
            />
          </>
        )}

        {tab === 'kitchen' &&
          (Object.keys(RECIPES) as RecipeId[]).map((id) => {
            const r = RECIPES[id];
            const pantryCost = r.pantry ?? {};
            const canCook =
              (Object.keys(r.cost) as CropId[]).every((c) => hud.inventory[c] >= (r.cost[c] ?? 0)) &&
              (Object.keys(pantryCost) as PantryId[]).every((p) => pantry[p] >= (pantryCost[p] ?? 0));
            const costText = [
              ...(Object.keys(r.cost) as CropId[]).map((c) => `${CROPS[c].emoji}${r.cost[c]}`),
              ...(Object.keys(pantryCost) as PantryId[]).map((p) => `${PANTRY_META[p].emoji}${pantryCost[p]}`),
            ].join(' ');
            const cooking = hud.activeCookRecipe === id;
            return (
              <ActionButton
                key={id}
                emoji={r.emoji}
                title={r.name}
                sub={cooking ? `烹煮中 ${Math.round(hud.activeCookProgress * 100)}%` : `需要 ${costText}`}
                tone="peach"
                badge={hud.readyDishCounts[id] > 0 ? `已備 ${hud.readyDishCounts[id]}` : undefined}
                price={`售價 💰 ${r.price}`}
                disabled={!canCook}
                onClick={() => engine.queueRecipe(id)}
              />
            );
          })}

        {tab === 'upgrades' &&
          UPGRADE_DEFS.map((u) => {
            const owned = hud.upgrades[u.id];
            return (
              <ActionButton
                key={u.id}
                emoji={u.title.split(' ')[0]}
                title={u.title.split(' ').slice(1).join(' ')}
                sub={u.desc}
                tone={u.isExpansion ? 'pink' : 'cream'}
                price={owned ? '已擁有' : `💰 ${u.cost}`}
                disabled={owned || coins < u.cost}
                onClick={() => engine.buyUpgrade(u.id)}
              />
            );
          })}
      </div>

      {showAchievements && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setShowAchievements(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2a190d]/50 p-4"
        >
          <div className="animate-modal-bounce max-h-[85vh] w-full max-w-[420px] overflow-y-auto rounded-3xl border-[3px] border-[#5a3e2b] bg-[#fffdf5] p-5">
            <h2 className="mb-3 text-center text-lg font-black">🏆 咖啡吧成就</h2>
            <ul className="flex flex-col gap-2">
              {ACHIEVEMENT_DEFS.map((a) => {
                const done = hud.unlockedAchievements[a.id];
                return (
                  <li
                    key={a.id}
                    className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2 ${
                      done ? 'border-[#5fb854] bg-[#ecf9e4]' : 'border-[#d7b899] bg-white opacity-75'
                    }`}
                  >
                    <span className="text-2xl">{a.icon}</span>
                    <span className="flex-1">
                      <span className="block text-sm font-extrabold">{a.title}</span>
                      <span className="block text-[11.5px] text-[#785842]">{a.description}</span>
                    </span>
                    <span className="text-xs font-black">{done ? '✅' : '🔒'}</span>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setShowAchievements(false)}
              className="mx-auto mt-4 block min-h-[42px] rounded-2xl bg-[#5a3e2b] px-6 font-extrabold text-[#fffdf5]"
            >
              關閉
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
