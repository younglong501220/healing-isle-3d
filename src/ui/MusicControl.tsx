import { useEffect, useState } from 'react';
import { Music } from 'lucide-react';
import { MUSIC_MODES, musicPlayer, type MusicMode } from '../audio/musicPlayer';

/** 頂端的音樂按鈕：點開選擇音樂模式 */
export function MusicControl() {
  const [mode, setMode] = useState<MusicMode>(musicPlayer.getMode());
  const [open, setOpen] = useState(false);
  useEffect(() => musicPlayer.subscribe(setMode), []);

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="music-button"
        aria-label="背景音樂"
        title="背景音樂"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#5a3e2b] shadow-md ${
          mode === 'off' ? 'bg-[#e9e2d6] text-[#9a8775]' : 'bg-[#fffdf5]/95'
        }`}
      >
        <Music className="h-5 w-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="關閉選單" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute top-12 right-0 z-40 flex w-[210px] flex-col gap-1 rounded-2xl border-2 border-[#5a3e2b] bg-[#fffdf5] p-2 shadow-lg">
            <div className="px-1 text-[12px] font-extrabold text-[#785842]">🎵 背景音樂</div>
            {MUSIC_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`music-${m.id}`}
                onClick={() => {
                  musicPlayer.setMode(m.id);
                  setOpen(false);
                }}
                className={`min-h-[40px] rounded-xl px-2.5 text-left text-[13px] font-bold ${
                  mode === m.id ? 'bg-[#ffe08a] text-[#5a3e2b]' : 'text-[#5a3e2b] hover:bg-[#fff4d6]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
