export class OnsenAudioFX {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private init(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    slideTo: number | null = null,
  ): void {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio failures when blocked by browser autoplay policy
    }
  }

  public coin(): void {
    this.playTone(880, 0.12, 'sine', 0.06, 1320);
    window.setTimeout(() => this.playTone(1318, 0.16, 'sine', 0.05), 60);
  }

  public build(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.09);
    window.setTimeout(() => this.playTone(659.25, 0.14, 'triangle', 0.09), 80);
    window.setTimeout(() => this.playTone(783.99, 0.22, 'triangle', 0.09), 160);
  }

  public splash(): void {
    this.playTone(420, 0.18, 'sine', 0.08, 720);
  }

  public stack(): void {
    this.playTone(660, 0.1, 'sine', 0.06);
    window.setTimeout(() => this.playTone(880, 0.14, 'sine', 0.06), 70);
  }

  public lantern(): void {
    this.playTone(587.33, 0.25, 'sine', 0.07, 440);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
