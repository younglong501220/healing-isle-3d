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

class MusicPlayer {
  private mode: MusicMode = 'auto';
  private area: TrackId = 'island';
  private current: { id: TrackId; el: HTMLAudioElement } | null = null;
  private fading = new Set<HTMLAudioElement>();
  private unlocked = false;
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

  /** 綁定「第一次點畫面就解鎖聲音」（手機瀏覽器的限制） */
  installUnlock(): () => void {
    const unlock = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      try {
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
      } catch {
        /* 不支援就算了 */
      }
      this.sync();
    };
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
    // 切到背景時暫停，回來再播
    const onVisible = () => {
      if (!this.current) return;
      if (document.hidden) this.current.el.pause();
      else if (this.unlocked) void this.current.el.play().catch(() => undefined);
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
    if (this.current?.id === want) {
      if (this.current.el.paused && !document.hidden) void this.current.el.play().catch(() => undefined);
      return;
    }
    if (this.current) {
      this.fading.add(this.current.el);
      this.current = null;
    }
    if (want) {
      const el = new Audio(audioUrl(TRACKS[want].file));
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      void el.play().catch(() => undefined);
      this.current = { id: want, el };
    }
    this.startFadeLoop();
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
      this.fading.forEach((el) => {
        el.volume = Math.min(1, Math.max(0, el.volume - delta));
        if (el.volume <= 0.001) {
          el.pause();
          el.removeAttribute('src');
          el.load();
          this.fading.delete(el);
        } else busy = true;
      });
      if (this.current && this.current.el.volume < VOLUME) {
        this.current.el.volume = Math.min(VOLUME, Math.max(0, this.current.el.volume + delta));
        busy = true;
      }
      this.rafId = busy ? requestAnimationFrame(step) : 0;
    };
    this.rafId = requestAnimationFrame(step);
  }
}

export const musicPlayer = new MusicPlayer();
