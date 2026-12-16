import { useEffect, useState } from 'react';
import { RotateCcw, Settings } from 'lucide-react';
import { MUSIC_MODES, musicPlayer, type MusicMode } from '../audio/musicPlayer';
import { buildId } from './UpdateBanner';
import { QUALITY_OPTIONS, qualityStore, type Quality } from '../island/quality';

interface Props {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRestart: () => void;
}

/** 右上角的 ⚙️ 設定：背景音樂、音效、畫質、重新開始 */
export function SettingsControl({ soundEnabled, onToggleSound, onRestart }: Props) {
  const [mode, setMode] = useState<MusicMode>(musicPlayer.getMode());
  const [quality, setQuality] = useState<Quality>(qualityStore.get());
  const [open, setOpen] = useState(false);
  useEffect(() => musicPlayer.subscribe(setMode), []);
  useEffect(() => qualityStore.subscribe(setQuality), []);

  const row = 'min-h-[38px] rounded-xl px-2 text-left text-[12.5px] font-bold';
  const on = 'bg-[#ffe08a] text-[#5a3e2b]';
  const off = 'text-[#5a3e2b] hover:bg-[#fff4d6]';

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="settings-button"
        aria-label="設定"
        title="設定：音樂、音效、畫質"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#5a3e2b] bg-[#fffdf5]/95 shadow-md max-sm:h-9 max-sm:w-9"
      >
        <Settings className="h-5 w-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="關閉設定" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute top-12 right-0 z-40 flex max-h-[calc(100dvh-4.5rem)] w-[min(300px,calc(100vw-16px))] flex-col gap-1 overflow-y-auto overscroll-contain rounded-2xl border-2 border-[#5a3e2b] bg-[#fffdf5] p-2 shadow-lg max-sm:top-11">
            <div className="px-1 text-[12px] font-extrabold text-[#785842]">🎵 背景音樂</div>
            <div className="grid grid-cols-2 gap-1">
              {MUSIC_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`music-${m.id}`}
                  onClick={() => musicPlayer.setMode(m.id)}
                  className={`${row} ${m.id === 'auto' ? 'col-span-2' : ''} ${mode === m.id ? on : off}`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="mt-1 px-1 text-[12px] font-extrabold text-[#785842]">🔔 音效</div>
            <button type="button" data-testid="sound-toggle" onClick={onToggleSound} className={`${row} ${soundEnabled ? on : off}`}>
              {soundEnabled ? '🔔 音效開著（點一下關閉）' : '🔕 音效關著（點一下開啟）'}
            </button>

            <div className="mt-1 px-1 text-[12px] font-extrabold text-[#785842]">🖥️ 畫質</div>
            <div className="grid grid-cols-3 gap-1">
              {QUALITY_OPTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  data-testid={`quality-${q.id}`}
                  title={q.hint}
                  onClick={() => qualityStore.set(q.id)}
                  className={`min-h-[38px] rounded-xl px-1 text-center text-[12px] font-bold ${quality === q.id ? on : off}`}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <div className="px-1 text-[11px] leading-snug text-[#8a6a52]">
              {QUALITY_OPTIONS.find((q) => q.id === quality)?.hint}。手機發燙或卡頓時選省電。
            </div>

            <button
              type="button"
              data-testid="restart-button"
              onClick={() => {
                setOpen(false);
                onRestart();
              }}
              className="mt-1 flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#e3b9a4] px-2 text-[12.5px] font-bold text-[#a2482a] hover:bg-[#fff0e8]"
            >
              <RotateCcw className="h-4 w-4" /> 重新開始（清除存檔）
            </button>
            <div className="px-1 pt-0.5 text-right text-[10.5px] text-[#a48a74]" data-testid="build-id">
              版本 {buildId}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
