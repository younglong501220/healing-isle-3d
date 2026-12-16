/**
 * 背景音樂播放器（全遊戲共用一個）。
 * 四首曲子：全島、溫泉谷、咖啡吧、田園。
 * 模式：跟著目前看的區域自動換曲，或固定播某一首，或關閉。
 * 換曲時會淡出淡入；手機要等玩家第一次點畫面後才能出聲。
 */

export type TrackId = 'island' | 'onsen' | 'cafe' | 'farm';
export type MusicMode = 'auto' | TrackId | 'off';

export const TRACKS: Record<TrackId, { file: string; name: string; emoji: string }> = {
  island: { file: 'island.mp3', name: '全島', emoji: '🏝️' },
  onsen: { file: 'onsen.mp3', name: '溫泉谷', emoji: '♨️' },
  cafe: { file: 'cafe.mp3', name: '咖啡吧', emoji: '☕' },
  farm: { file: 'farm.mp3', name: '田園', emoji: '🌾' },
};

export const MUSIC_MODES: { id: MusicMode; label: string }[] = [
  { id: 'auto', label: '🔄 跟著區域自動換曲' },
  { id: 'island', label: '🏝️ 只播全島曲' },
  { id: 'onsen', label: '♨️ 只播溫泉谷曲' },
  { id: 'cafe', label: '☕ 只播咖啡吧曲' },
  { id: 'farm', label: '🌾 只播田園曲' },
  { id: 'off', label: '🔇 關閉音樂' },
];

const PREF_KEY = 'healing-isle-3d:bgm';
const VOLUME = 0.45;
const FADE_SECONDS = 1.2;

function audioUrl(file: string): string {
  return `${import.meta.env.BASE_URL}audio/${file}`;
}

/** iPhone / iPad 的 Safari 不能用程式改音量（volume 永遠是 1），只能直接切換 */
function volumeIsControllable(): boolean {
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

class MusicPlayer {
  private mode: MusicMode = 'auto';
  private area: TrackId = 'island';
  /** 每首曲子固定一個播放器，重複使用，不會多開 */
  private els = new Map<TrackId, HTMLAudioElement>();
  private current: TrackId | null = null;
  /** 正在淡出的曲子，以及開始淡出的時間 */
  private fading = new Map<HTMLAudioElement, number>();
  private unlocked = false;
  private canFade = true;
  private listeners = new Set<(mode: MusicMode) => void>();
  private rafId = 0;
  private lastTime = 0;

  constructor() {
    try {
      const saved = localStorage.getItem(PREF_KEY) as MusicMode | null;
      if (saved && MUSIC_MODES.some((m) => m.id === saved)) this.mode = saved;
    } catch {
      /* 讀不到偏好就用預設 */
    }
  }

  private getEl(id: TrackId): HTMLAudioElement {
    let el = this.els.get(id);
    if (!el) {
      el = new Audio(audioUrl(TRACKS[id].file));
      el.loop = true;
      el.preload = 'metadata';
      this.els.set(id, el);
    }
    return el;
  }

  /** 綁定「第一次點畫面就解鎖聲音」（手機瀏覽器的限制） */
  installUnlock(): () => void {
    const unlock = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      this.canFade = volumeIsControllable();
      try {
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
      } catch {
        /* 不支援就算了 */
      }
      // 手機只允許「在點擊當下」開始播放。所以趁這一下把四首都靜音試播一次，
      // 之後換區域（不在點擊當下）才播得出來。
      const want = this.getWantedTrack();
      (Object.keys(TRACKS) as TrackId[]).forEach((id) => {
        if (id === want) return;
        const el = this.getEl(id);
        el.muted = true;
        el.play()
          .then(() => {
            if (this.current !== id) el.pause();
          })
          .catch(() => undefined)
          .finally(() => {
            el.muted = false;
          });
      });
      this.sync();
    };
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
    // 切到背景時暫停，回來再播
    const onVisible = () => {
      if (document.hidden) {
        this.els.forEach((el) => el.pause());
      } else if (this.unlocked && this.current) {
        void this.getEl(this.current).play().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      events.forEach((e) => window.removeEventListener(e, unlock));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }

  getMode(): MusicMode {
    return this.mode;
  }

  /** 目前應該播哪一首（關閉時為 null） */
  getWantedTrack(): TrackId | null {
    if (this.mode === 'off') return null;
    return this.mode === 'auto' ? this.area : this.mode;
  }

  setMode(mode: MusicMode): void {
    this.mode = mode;
    try {
      localStorage.setItem(PREF_KEY, mode);
    } catch {
      /* 存不了就只在這次有效 */
    }
    this.listeners.forEach((cb) => cb(mode));
    this.sync();
  }

  /** 玩家切換到某個區域時呼叫 */
  setArea(area: TrackId): void {
    if (this.area === area) return;
    this.area = area;
    if (this.mode === 'auto') this.sync();
  }

  subscribe(cb: (mode: MusicMode) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private sync(): void {
    if (!this.unlocked) return;
    const want = this.getWantedTrack();
    if (this.current === want) {
      if (want) {
        const el = this.getEl(want);
        if (el.paused && !document.hidden) void el.play().catch(() => undefined);
      }
      return;
    }
    const old = this.current ? this.getEl(this.current) : null;
    this.current = want;
    if (old && this.canFade) this.fading.set(old, performance.now());
    if (!this.canFade) {
      // 不能淡出的手機：除了要播的那首，其他全部停下來（保險起見全部檢查一遍）
      this.els.forEach((el, id) => {
        if (id !== want) el.pause();
      });
    }
    if (want) {
      const el = this.getEl(want);
      this.fading.delete(el);
      el.muted = false;
      if (this.canFade && el.paused) el.volume = 0;
      if (!document.hidden) void el.play().catch(() => undefined);
    }
    if (this.canFade) this.startFadeLoop();
  }

  private startFadeLoop(): void {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const step = (now: number) => {
      // rAF 的時間戳可能比 performance.now() 早一點，負數會讓音量變成負的
      const dt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      const delta = (dt / FADE_SECONDS) * VOLUME;
      let busy = false;
      this.fading.forEach((startedAt, el) => {
        el.volume = Math.min(1, Math.max(0, el.volume - delta));
        // 音量改不動的瀏覽器（淡出永遠不會結束）：時間到就直接停
        const tooLong = now - startedAt > FADE_SECONDS * 2000;
        if (el.volume <= 0.001 || tooLong) {
          el.pause();
          this.fading.delete(el);
        } else busy = true;
      });
      const cur = this.current ? this.getEl(this.current) : null;
      if (cur && cur.volume < VOLUME) {
        cur.volume = Math.min(VOLUME, Math.max(0, cur.volume + delta));
        busy = true;
      } else if (cur && cur.volume > VOLUME + 0.001) {
        cur.volume = VOLUME;
      }
      this.rafId = busy ? requestAnimationFrame(step) : 0;
    };
    this.rafId = requestAnimationFrame(step);
  }
}

export const musicPlayer = new MusicPlayer();
