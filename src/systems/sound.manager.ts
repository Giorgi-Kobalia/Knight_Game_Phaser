const MUTE_STORAGE_KEY = "knight_game_muted";

export class SoundManager {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? "1" : "0");
    if (!this.muted) {
      this.ensureContext();
      this.uiClick();
    }
    return this.muted;
  }

  public unlock() {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = "triangle",
    volume: number = 0.18,
    delay: number = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    filterFreqStart: number,
    filterFreqEnd: number,
    volume: number = 0.15,
    filterType: BiquadFilterType = "bandpass",
    delay: number = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreqStart, now);
    if (filterFreqEnd !== filterFreqStart) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, filterFreqEnd),
        now + duration
      );
    }
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public uiClick() {
    this.playTone(620, 880, 0.06, "sine", 0.1);
  }

  public swordSwing(fireBuff: boolean = false) {
    this.playNoise(0.13, fireBuff ? 2400 : 1800, 420, 0.16, "bandpass");
    this.playTone(fireBuff ? 460 : 320, 120, 0.11, "triangle", 0.12);
    if (fireBuff) {
      this.playNoise(0.16, 900, 300, 0.1, "lowpass", 0.02);
    }
  }

  public enemyHit() {
    this.playTone(170, 55, 0.11, "sawtooth", 0.2);
    this.playNoise(0.09, 2800, 600, 0.18, "highpass");
  }

  public enemyKill() {
    this.playTone(210, 65, 0.14, "sawtooth", 0.2);
    this.playNoise(0.12, 3200, 450, 0.2, "bandpass");
    this.playTone(520, 780, 0.09, "triangle", 0.09, 0.04);
  }

  public shieldBlock() {
    this.playTone(520, 260, 0.14, "square", 0.14);
    this.playTone(1180, 760, 0.18, "triangle", 0.14);
    this.playNoise(0.08, 3500, 1200, 0.14, "highpass");
  }

  public perfectParry() {
    this.playTone(880, 1760, 0.22, "sine", 0.2);
    this.playTone(1320, 1320, 0.32, "triangle", 0.16, 0.02);
    this.playTone(2640, 1980, 0.28, "sine", 0.11, 0.04);
    this.playNoise(0.07, 4500, 1800, 0.16, "highpass");
  }

  public guardBreak() {
    this.playTone(240, 75, 0.28, "sawtooth", 0.22);
    this.playNoise(0.2, 1600, 220, 0.2, "lowpass");
  }

  public dash() {
    this.playNoise(0.16, 650, 2400, 0.16, "bandpass");
    this.playTone(240, 560, 0.12, "sine", 0.09);
  }

  public arrowShoot() {
    this.playTone(420, 210, 0.09, "triangle", 0.1);
    this.playNoise(0.1, 3200, 1200, 0.09, "bandpass");
  }

  public skullCast() {
    this.playTone(480, 160, 0.22, "sawtooth", 0.11);
    this.playTone(360, 110, 0.24, "sine", 0.1, 0.04);
  }

  public playerHurt() {
    this.playTone(190, 58, 0.24, "sawtooth", 0.24);
    this.playTone(130, 45, 0.26, "square", 0.15, 0.03);
    this.playNoise(0.15, 1100, 200, 0.22, "lowpass");
  }

  public pickup() {
    this.playTone(523.25, 523.25, 0.09, "triangle", 0.14, 0);
    this.playTone(659.25, 659.25, 0.09, "triangle", 0.14, 0.07);
    this.playTone(783.99, 1046.5, 0.18, "triangle", 0.16, 0.14);
  }

  public waveStart() {
    this.playTone(392, 392, 0.12, "triangle", 0.14, 0);
    this.playTone(523.25, 523.25, 0.14, "triangle", 0.15, 0.1);
    this.playTone(659.25, 659.25, 0.28, "triangle", 0.17, 0.21);
  }

  public bossWarning() {
    this.playTone(146.83, 138.59, 0.35, "sawtooth", 0.18, 0);
    this.playTone(110, 98, 0.55, "sawtooth", 0.2, 0.32);
    this.playTone(220, 196, 0.5, "triangle", 0.12, 0.32);
  }

  public gameOver() {
    this.playTone(392, 370, 0.22, "sawtooth", 0.16, 0);
    this.playTone(349.23, 330, 0.22, "sawtooth", 0.16, 0.2);
    this.playTone(293.66, 220, 0.48, "sawtooth", 0.18, 0.4);
  }

  public coinPickup() {
    this.playTone(987.77, 987.77, 0.07, "square", 0.1, 0);
    this.playTone(1318.5, 1318.5, 0.16, "square", 0.11, 0.06);
  }

  public bombExplosion() {
    this.playTone(150, 32, 0.42, "sawtooth", 0.26, 0);
    this.playTone(95, 28, 0.48, "triangle", 0.22, 0.02);
    this.playNoise(0.38, 1800, 140, 0.28, "lowpass", 0);
  }

  public bossBlink() {
    this.playTone(680, 220, 0.14, "sine", 0.13, 0);
    this.playNoise(0.12, 2400, 700, 0.11, "bandpass", 0);
  }

  public summon() {
    this.playTone(196, 392, 0.25, "sawtooth", 0.13, 0);
    this.playTone(293.66, 587.33, 0.28, "triangle", 0.12, 0.08);
  }
}
