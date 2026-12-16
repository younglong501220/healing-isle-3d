import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, CircleHelp } from 'lucide-react';
import { IslandEngine, type IslandHud, type IslandSave } from './island/IslandEngine';
import { PANTRY_META, type FocusId, type PantryId, type ZoneId } from './island/host';
import type { HudSnapshot as OnsenHud } from './zones/onsen/types';
import type { GameSnapshot as CafeHud } from './zones/cafe/constants';
import type { GameHudState as FarmHud, ModalInfo as FarmModal } from './zones/farm/types';
import { clearSave, readSave, startAutoSave, writeSave } from './saveGame';
import { OnsenPanel } from './ui/OnsenPanel';
import { CafePanel } from './ui/CafePanel';
import { FarmPanel } from './ui/FarmPanel';
import { OverviewPanel } from './ui/OverviewPanel';
import { SettingsControl } from './ui/SettingsControl';
import { UpdateBanner } from './ui/UpdateBanner';
import { GuideModal } from './ui/GuideModal';
import { musicPlayer } from './audio/musicPlayer';
import { ISLAND_WEATHER } from './island/weather';

// 全島統一存檔：共用金幣、時間、三個區域的進度
const SAVE_KEY = 'healing-isle-3d-save-v1:progress';
let savingDisabled = false;

const GUIDE_SEEN_KEY = 'healing-isle-3d-save-v1:guideSeen';

const TABS: { id: FocusId; emoji: string; label: string }[] = [
  { id: 'island', emoji: '🏝️', label: '全島' },
  { id: 'onsen', emoji: '♨️', label: '溫泉谷' },
  { id: 'cafe', emoji: '☕', label: '咖啡吧' },
  { id: 'farm', emoji: '🌾', label: '田園' },
];

const PHASE_META = {
  dawn: { icon: '🌄', label: '清晨' },
  day: { icon: '☀️', label: '白天' },
  sunset: { icon: '🌅', label: '黃昏' },
  night: { icon: '🌙', label: '夜晚' },
} as const;

interface Toast {
  id: number;
  text: string;
}
interface Floating {
  id: number;
  x: number;
  y: number;
  text: string;
  isGold: boolean;
}

declare global {
  interface Window {
    __island?: IslandEngine;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IslandEngine | null>(null);
  const idRef = useRef(0);

  const [island, setIsland] = useState<IslandHud | null>(null);
  const [onsenHud, setOnsenHud] = useState<OnsenHud | null>(null);
  const [cafeHud, setCafeHud] = useState<CafeHud | null>(null);
  const [farmHud, setFarmHud] = useState<FarmHud | null>(null);
  const [farmModal, setFarmModal] = useState<FarmModal | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [floats, setFloats] = useState<Floating[]>([]);
  const [contextLost, setContextLost] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_SEEN_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const closeGuide = useCallback(() => {
    setGuideOpen(false);
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      /* 存不了就下次再顯示 */
    }
  }, []);

  const pushToast = useCallback((text: string) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2600);
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;
    const onError = (e: ErrorEvent) => setErrorText(String(e.message || e.error).slice(0, 200));
    const onRejection = (e: PromiseRejectionEvent) => setErrorText(String(e.reason).slice(0, 200));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    let engine: IslandEngine;
    try {
      engine = new IslandEngine(mount, overlay, {
        onIslandHud: setIsland,
        onOnsenHud: setOnsenHud,
        onCafeHud: setCafeHud,
        onFarmHud: setFarmHud,
        onFloatingText: (x, y, text, isGold) => {
          const id = ++idRef.current;
          setFloats((prev) => [...prev.slice(-14), { id, x, y, text, isGold }]);
          window.setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), 1350);
        },
        onFarmModal: setFarmModal,
        onToast: pushToast,
        onContextLost: setContextLost,
      });
    } catch (err) {
      setWebglFailed(true);
      setErrorText(String(err).slice(0, 200));
      return () => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onRejection);
      };
    }
    engineRef.current = engine;
    if (import.meta.env.VITE_TEST === '1' || new URLSearchParams(window.location.search).has('debug')) window.__island = engine;

    if (engine.applySaveData(readSave<IslandSave>(SAVE_KEY))) pushToast('📂 已讀取上次的小島進度');
    const stop = startAutoSave(() => {
      if (!savingDisabled) writeSave(SAVE_KEY, engine.toSaveData());
    });
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      stop();
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  const go = useCallback((id: FocusId) => {
    engineRef.current?.setFocus(id);
    setDockOpen(true);
  }, []);

  const restart = useCallback(() => {
    if (!window.confirm('確定要重新開始嗎？金幣和三個區域的進度都會回到最初。')) return;
    savingDisabled = true;
    clearSave(SAVE_KEY);
    window.location.reload();
  }, []);

  const engine = engineRef.current;
  const focus = island?.focus ?? 'island';
  const weatherSpec = ISLAND_WEATHER[island?.weather ?? 'clear'];
  useEffect(() => musicPlayer.setArea(focus), [focus]);
  useEffect(() => musicPlayer.installUnlock(), []);

  // 3D 畫面避開下方（或橫放時右側）的操作區：把畫面中心移到沒被蓋住的地方
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const update = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const rect = el.getBoundingClientRect();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const side = rect.left > w * 0.4;
      eng.setViewInsets(side ? Math.max(0, w - rect.left) : 0, side ? 0 : Math.max(0, h - rect.top));
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    window.addEventListener('resize', update);
    const t = window.setInterval(update, 1500);
    update();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
      window.clearInterval(t);
    };
  }, [dockOpen, focus]);
  const coins = island?.coins ?? 0;
  const pantry = island?.pantry ?? { cabbage: 0, pumpkin: 0, mushroom: 0, egg: 0 };
  const phase = island ? PHASE_META[island.phase] : PHASE_META.day;

  return (
    <main className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="absolute inset-0" />
      <div ref={overlayRef} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />

      {/* 田園飄字 */}
      <div className="pointer-events-none absolute inset-0 z-[11] overflow-hidden">
        {floats.map((f) => (
          <div
            key={f.id}
            style={{ left: f.x, top: f.y }}
            className={`animate-float-up absolute font-black whitespace-nowrap [text-shadow:0_2px_4px_rgba(74,46,27,0.88)] ${
              f.isGold ? 'text-base text-[#ffe26a]' : 'text-sm text-[#fff8e7]'
            }`}
          >
            {f.text}
          </div>
        ))}
      </div>

      {/* 頂部列 */}
      <header className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex flex-wrap items-start justify-between gap-1.5 p-2 sm:p-3">
        <div className="pointer-events-auto flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border-2 border-[#5a3e2b] bg-[#fffdf5]/95 px-2.5 py-1.5 shadow-md max-sm:gap-x-1.5 max-sm:px-2 max-sm:py-1">
          <span className="hidden text-[15px] font-black whitespace-nowrap sm:inline">🏝️ 療癒島嶼</span>
          <span data-testid="coins" className="rounded-xl bg-[#fff4c2] px-2 py-0.5 text-[15px] font-black text-[#c2620c] tabular-nums max-sm:px-1.5 max-sm:text-[14px]">
            💰 {coins}
          </span>
          <span data-testid="pantry" title="田園食材（咖啡吧和溫泉會用到）" className="text-[12.5px] font-bold whitespace-nowrap tabular-nums max-sm:text-[11.5px]">
            {(Object.keys(PANTRY_META) as PantryId[]).map((id) => `${PANTRY_META[id].emoji}${pantry[id]}`).join(' ')}
          </span>
          <button
            type="button"
            onClick={() => engineRef.current?.skipTimeOfDay()}
            title="快轉到下一個時段"
            className="min-h-[32px] min-w-[32px] rounded-xl border border-[#c9a673] px-2 text-[12.5px] font-bold whitespace-nowrap max-sm:px-1.5"
          >
            {phase.icon}<span className="max-sm:hidden"> {phase.label}</span>
          </button>
          <button
            type="button"
            data-testid="weather-button"
            onClick={() => engineRef.current?.cycleWeather()}
            title={`天氣：${weatherSpec.label}（點一下換天氣）`}
            className="min-h-[32px] min-w-[32px] rounded-xl border border-[#c9a673] px-2 text-[12.5px] font-bold whitespace-nowrap max-sm:px-1.5"
          >
            {weatherSpec.emoji}<span className="max-sm:hidden"> {weatherSpec.label}</span>
          </button>
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="guide-button"
            aria-label="玩法說明"
            title="玩法說明"
            onClick={() => setGuideOpen(true)}
            className="flex h-10 w-10 max-sm:h-9 max-sm:w-9 items-center justify-center rounded-full border-2 border-[#5a3e2b] bg-[#fffdf5]/95 shadow-md"
          >
            <CircleHelp className="h-5 w-5" />
          </button>
          <SettingsControl
            soundEnabled={island?.soundEnabled !== false}
            onToggleSound={() => engineRef.current?.toggleSound()}
            onRestart={restart}
          />
        </div>
      </header>

      {guideOpen && <GuideModal onClose={closeGuide} />}
      <UpdateBanner />

      {/* 提示訊息 */}
      <div className="pointer-events-none absolute top-16 left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast max-w-[88vw] rounded-2xl border-2 border-[#5a3e2b] bg-[#fffdf5] px-3.5 py-1.5 text-center text-[13px] font-bold shadow-lg"
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* 底部操作區 */}
      <div ref={dockRef} className="isle-dock pointer-events-none absolute right-0 bottom-0 left-0 z-20 flex flex-col items-center gap-1.5 px-2 pb-[max(8px,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border-2 border-[#5a3e2b] bg-[#fffdf5]/95 p-1 shadow-md">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`tab-${t.id}`}
              onClick={() => go(t.id)}
              className={`min-h-[38px] rounded-full px-3 text-[13px] font-extrabold whitespace-nowrap transition max-sm:px-2.5 [@media(max-height:500px)]:min-h-[32px] ${
                focus === t.id ? 'bg-[#5a3e2b] text-[#fffdf5]' : 'text-[#5a3e2b]'
              }`}
            >
              {t.emoji} {t.label}
            </button>
          ))}
          <button
            type="button"
            aria-label={dockOpen ? '收起操作列' : '展開操作列'}
            onClick={() => setDockOpen((v) => !v)}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-[#5a3e2b] [@media(max-height:500px)]:h-[32px]"
          >
            {dockOpen ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
          </button>
        </div>
        {dockOpen && (
          <div data-testid="dock-panel" className="isle-dock-panel pointer-events-auto max-h-[46dvh] w-full max-w-[980px] overflow-y-auto overscroll-contain rounded-3xl border-2 border-[#5a3e2b] bg-[#fff8ea]/93 px-2.5 py-2 shadow-lg backdrop-blur-sm [@media(max-height:500px)]:max-h-[40dvh] [@media(max-height:500px)]:py-1.5">
            {focus === 'island' && <OverviewPanel
                onGo={(id: ZoneId) => go(id)}
                visitors={island?.visitors ?? 0}
                toursDone={island?.toursDone ?? 0}
                coins={coins}
                decor={island?.decor ?? null}
                engine={engine}
              />}
            {focus === 'onsen' && <OnsenPanel hud={onsenHud} coins={coins} engine={engine?.onsen ?? null} />}
            {focus === 'cafe' && <CafePanel hud={cafeHud} coins={coins} engine={engine?.cafe ?? null} pantry={pantry} />}
            {focus === 'farm' && <FarmPanel hud={farmHud} coins={coins} engine={engine?.farm ?? null} onWeather={(w) => engine?.setWeather(w)} />}
          </div>
        )}
      </div>

      {/* 田園事件視窗 */}
      {farmModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setFarmModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2a190d]/50 p-4"
        >
          <div className="animate-modal-bounce w-full max-w-[420px] rounded-3xl border-[3px] border-[#5a3e2b] bg-[#fffdf5] p-5 text-center">
            <div className="mb-2 inline-block rounded-lg bg-[#e8604c] px-3 py-0.5 text-[13px] font-extrabold text-white">
              {farmModal.seal}
            </div>
            <h2 className="mb-2 text-xl font-black">{farmModal.title}</h2>
            <p className="mb-4 rounded-2xl bg-[#fff4de] px-3 py-2.5 text-[14.5px] leading-relaxed">{farmModal.body}</p>
            <button
              type="button"
              onClick={() => setFarmModal(null)}
              className="min-h-[44px] rounded-2xl bg-[#5a3e2b] px-7 font-extrabold text-[#fffdf5]"
            >
              繼續悠閒種田
            </button>
          </div>
        </div>
      )}

      {errorText && !webglFailed && (
        <button
          type="button"
          onClick={() => setErrorText(null)}
          className="absolute top-16 right-2 z-[45] max-w-[80vw] rounded-xl bg-[#7f1d1d]/90 px-3 py-1.5 text-left text-[11px] text-white"
        >
          ⚠️ 發生錯誤（截圖給我看，點一下關閉）：{errorText}
        </button>
      )}

      {(contextLost || webglFailed) && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#fffdf5]/95 p-6 text-center">
          <div className="max-w-sm rounded-3xl border-2 border-[#5a3e2b] bg-white p-5">
            <h2 className="mb-2 text-lg font-black">3D 畫面暫時停止了</h2>
            <p className="mb-4 text-sm">
              {webglFailed
                ? '這個瀏覽器無法啟動 3D 繪圖（WebGL），請開啟硬體加速或換個瀏覽器。'
                : '瀏覽器暫停了 3D 繪圖，進度已自動存好，重新整理就能繼續。'}
            </p>
            {webglFailed && errorText && <p className="mb-3 text-[11px] break-all text-[#9a3412]">{errorText}</p>}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] rounded-2xl bg-[#5a3e2b] px-6 font-extrabold text-[#fffdf5]"
            >
              重新整理
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
