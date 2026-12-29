import type { Rating } from './types';

// Musical 16-note ascending C-major pentatonic combo phrase (harmonizes with BGM in C major / A minor!)
const COMBO_MELODY_HZ = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  783.99, // G5
  659.25, // E5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  1046.5, // C6
];

// Crisp C-major pentatonic scale for Key 1 tactile wood/jade pluck
const KEY1_SCALE_HZ = [
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
];

// 64-step (4-bar, 16 eighth-notes per 2 bars / 4 bars of 16 steps) Nintendo-Dojo BGM in C Major / A Minor
// Progression (Calm & Fever): Fmaj7 -> G6 -> Em7 -> Am7 (uplifting, bright, classic Nintendo RPG/Dojo vibe)
const BGM_BASS_CALM: Array<number | null> = [
  // Bar 1 (Fmaj7)
  87.31, null, null, 87.31, null, null, 130.81, null, 87.31, null, 130.81, null, 110.0, null, 98.0, null,
  // Bar 2 (G6)
  98.0, null, null, 98.0, null, null, 146.83, null, 98.0, null, 146.83, null, 123.47, null, 110.0, null,
  // Bar 3 (Em7)
  82.41, null, null, 82.41, null, null, 123.47, null, 82.41, null, 123.47, null, 98.0, null, 110.0, null,
  // Bar 4 (Am7 -> G)
  110.0, null, null, 110.0, null, null, 164.81, null, 110.0, null, 130.81, null, 146.83, null, 98.0, null,
];

// Boss progression: Am -> F -> G -> E7/Am (heroic, driving Nintendo mini-boss energy)
const BGM_BASS_BOSS: Array<number | null> = [
  // Bar 1 (Am)
  110.0, null, 110.0, null, 164.81, null, 110.0, 130.81, 110.0, null, 110.0, null, 164.81, null, 146.83, null,
  // Bar 2 (F)
  87.31, null, 87.31, null, 130.81, null, 87.31, 110.0, 87.31, null, 87.31, null, 130.81, null, 110.0, null,
  // Bar 3 (G)
  98.0, null, 98.0, null, 146.83, null, 98.0, 123.47, 98.0, null, 98.0, null, 146.83, null, 130.81, null,
  // Bar 4 (Em -> G -> Am turnaround)
  82.41, null, 82.41, null, 123.47, null, 98.0, null, 110.0, null, 123.47, null, 130.81, null, 146.83, null,
];

// Lush chordal arpeggio accompaniment (warm mid-range koto/harp)
const BGM_ARP_CALM: Array<number | null> = [
  // Bar 1 (Fmaj7: C5, E5, A4, E5)
  null, 329.63, null, 440.0, null, 523.25, null, 440.0, null, 329.63, null, 440.0, null, 523.25, null, 392.0,
  // Bar 2 (G6: D5, E5, B4, G4)
  null, 392.0, null, 493.88, null, 587.33, null, 493.88, null, 392.0, null, 493.88, null, 587.33, null, 440.0,
  // Bar 3 (Em7: B4, D5, G4, E5)
  null, 329.63, null, 392.0, null, 493.88, null, 392.0, null, 329.63, null, 392.0, null, 493.88, null, 440.0,
  // Bar 4 (Am7: C5, E5, G5, E5)
  null, 329.63, null, 440.0, null, 523.25, null, 440.0, null, 392.0, null, 440.0, null, 523.25, null, 392.0,
];

// Catchy 4-bar Nintendo-style pentatonic lead melody (Calm & Fever)
const BGM_LEAD_CALM: Array<number | null> = [
  // Bar 1
  523.25, null, 659.25, null, 783.99, null, null, 659.25, 587.33, null, 523.25, null, 440.0, null, null, null,
  // Bar 2
  587.33, null, 659.25, null, 783.99, null, 880.0, null, 783.99, null, null, 659.25, 587.33, null, null, null,
  // Bar 3
  659.25, null, 783.99, null, 1046.5, null, null, 880.0, 783.99, null, 659.25, null, 523.25, null, 587.33, null,
  // Bar 4
  659.25, null, null, 587.33, 523.25, null, 440.0, null, 523.25, null, 659.25, null, 783.99, null, null, null,
];

// Heroic 4-bar Boss lead melody (bright, rhythmic, exhilarating)
const BGM_LEAD_BOSS: Array<number | null> = [
  // Bar 1
  659.25, null, 783.99, 880.0, null, 783.99, 659.25, null, 523.25, null, 659.25, null, 880.0, null, 783.99, null,
  // Bar 2
  698.46, null, 880.0, 1046.5, null, 880.0, 698.46, null, 659.25, null, 587.33, null, 523.25, null, null, null,
  // Bar 3
  587.33, null, 783.99, 880.0, null, 783.99, 587.33, null, 659.25, null, 783.99, null, 1046.5, null, 880.0, null,
  // Bar 4
  987.77, null, 880.0, null, 783.99, null, 659.25, null, 783.99, null, 880.0, null, 1046.5, null, null, null,
];

// Fever high celesta counter-sparkle
const BGM_FEVER_SPARKLE: Array<number | null> = [
  null, null, null, 1318.51, null, null, 1567.98, null, null, null, 1046.5, null, null, 1318.51, null, null,
  null, null, null, 1479.98, null, null, 1567.98, null, null, null, 1318.51, null, null, 1174.66, null, null,
  null, null, null, 1567.98, null, null, 1760.0, null, null, null, 1318.51, null, null, 1046.5, null, null,
  null, null, null, 1318.51, null, null, 1567.98, null, null, 1760.0, null, null, 2093.0, null, null, null,
];

/**
 * Smooth hyperbolic-tangent soft-clipper curve.
 * Prevents harsh digital clipping/popping while keeping transients crisp and open.
 */
function makeSoftClipCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
  const curve = new Float32Array(buffer);
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

/**
 * Keep sparkling bell overtones crystalline and bright without piercing screech.
 */
function clampSparkleHz(hz: number, maxHz = 3200): number {
  let f = hz;
  while (f > maxHz) {
    f *= 0.5;
  }
  return f;
}

/**
 * Detect Safari (macOS/iOS WebKit) without matching Chrome/Edge/Firefox on desktop or iOS.
 */
function detectSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return (
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/i.test(ua)
  );
}

// Pre-allocated stereo pan slots so notes never allocate StereoPannerNodes per trigger
const PAN_SLOTS = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6] as const;

class SoundEngine {
  private readonly isSafari = detectSafari();
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private punchBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private spectrumBuf: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private crispNoiseBuffer: AudioBuffer | null = null;
  private panPools = new WeakMap<AudioNode, AudioNode[]>();
  private keepAliveSource: ConstantSourceNode | null = null;
  private keepAliveGain: GainNode | null = null;
  private keepAliveIdleTimer: number | null = null;
  private hiddenAt: number | null = null;
  private lastSoundAt = 0;
  private hasInteracted = false;
  private needsContextReset = false;
  private volume = 0.9;
  private muted = false;
  private bgmEnabled = true;
  private bgmActive = false;
  private bgmIntensity: 'calm' | 'boss' | 'fever' = 'calm';
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  constructor() {
    this.bindLifecycleEvents();
  }

  /**
   * Safari/WebKit audio lifecycle management:
   * - Pause BGM & keep-alive when tab is hidden so WebKit doesn't pile up throttled timers.
   * - Recycle AudioContext after long backgrounding, bfcache restore, or 'interrupted' state
   *   to prevent Safari's CoreAudio buffer from drifting into high latency.
   * - Pre-warm AudioContext on pointerdown after a reset so the first keystroke has zero stall.
   */
  private bindLifecycleEvents(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.hiddenAt = performance.now();
        this.stopBgmLoop();
        this.stopKeepAlive();
        return;
      }

      const hiddenMs =
        this.hiddenAt !== null ? performance.now() - this.hiddenAt : 0;
      this.hiddenAt = null;

      if (this.ctx) {
        const state = this.ctx.state as string;
        if (
          state === 'closed' ||
          state === 'interrupted' ||
          (this.isSafari && hiddenMs >= 10_000)
        ) {
          this.resetContext();
        } else if (state === 'suspended' && this.bgmActive && !this.muted) {
          void this.ctx.resume();
        }
      }

      if (
        this.bgmActive &&
        !this.muted &&
        this.bgmEnabled &&
        this.bgmTimer === null
      ) {
        this.startBgmLoop();
      }
    });

    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.ctx) {
        this.resetContext();
      }
    });

    // On Safari, clicking back into the page pre-warms a reset/suspended AudioContext
    // before the player hits their first keystroke.
    if (this.isSafari) {
      window.addEventListener(
        'pointerdown',
        () => {
          if (!this.hasInteracted || this.muted) return;
          if (
            !this.ctx ||
            this.needsContextReset ||
            (this.ctx.state as string) !== 'running'
          ) {
            this.ensureContext();
          }
        },
        { passive: true, capture: true }
      );
    }
  }

  /** Cleanly tear down the current AudioContext so the next sound gets a fresh low-latency session */
  public resetContext(): void {
    this.stopKeepAlive();
    const oldCtx = this.ctx;
    this.ctx = null;
    this.masterGain = null;
    this.dryBus = null;
    this.punchBus = null;
    this.wetBus = null;
    this.bgmBus = null;
    this.analyser = null;
    this.spectrumBuf = null;
    this.noiseBuffer = null;
    this.crispNoiseBuffer = null;
    this.panPools = new WeakMap<AudioNode, AudioNode[]>();
    this.needsContextReset = false;

    if (oldCtx && oldCtx.state !== 'closed') {
      try {
        oldCtx.onstatechange = null;
        void oldCtx.close().catch(() => {});
      } catch {
        // Ignore close errors on already-torn-down WebKit contexts
      }
    }
  }

  /** Keep Safari's CoreAudio IOProc warm during active play (auto-stops after 25s idle or when hidden) */
  private touchKeepAlive(ctx: AudioContext): void {
    if (
      !this.isSafari ||
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      document.hidden ||
      !this.masterGain
    ) {
      return;
    }

    if (
      !this.keepAliveSource &&
      typeof ctx.createConstantSource === 'function'
    ) {
      try {
        const src = ctx.createConstantSource();
        src.offset.setValueAtTime(0, ctx.currentTime);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, ctx.currentTime);
        src.connect(g).connect(this.masterGain);
        src.start();
        this.keepAliveSource = src;
        this.keepAliveGain = g;
      } catch {
        // Ignore if browser rejects keep-alive creation
      }
    }

    if (this.keepAliveIdleTimer !== null) {
      window.clearTimeout(this.keepAliveIdleTimer);
    }
    this.keepAliveIdleTimer = window.setTimeout(() => {
      this.keepAliveIdleTimer = null;
      this.stopKeepAlive();
    }, 25_000);
  }

  private stopKeepAlive(): void {
    if (this.keepAliveIdleTimer !== null) {
      window.clearTimeout(this.keepAliveIdleTimer);
      this.keepAliveIdleTimer = null;
    }
    if (this.keepAliveSource) {
      try {
        this.keepAliveSource.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        this.keepAliveSource.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.keepAliveSource = null;
    }
    if (this.keepAliveGain) {
      try {
        this.keepAliveGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.keepAliveGain = null;
    }
  }

  /** Pre-allocate static stereo panner buses for a destination node */
  private buildPanPool(ctx: AudioContext, dest: AudioNode): void {
    const hasPanner = typeof ctx.createStereoPanner === 'function';
    const pool: AudioNode[] = PAN_SLOTS.map((slot) => {
      if (slot === 0 || !hasPanner) return dest;
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(slot, ctx.currentTime);
      panner.connect(dest);
      return panner;
    });
    this.panPools.set(dest, pool);
  }

  /** Resolve a pre-allocated stereo pan bus without creating any AudioNodes */
  private getPanTarget(dest: AudioNode, pan: number): AudioNode {
    if (pan === 0) return dest;
    const pool = this.panPools.get(dest);
    if (!pool) return dest;
    const clamped = Math.max(-0.6, Math.min(0.6, pan));
    const idx = Math.round(((clamped + 0.6) / 1.2) * (PAN_SLOTS.length - 1));
    return pool[idx] ?? dest;
  }

  /**
   * Explicitly disconnect finished temporary nodes when their source ends.
   * Prevents Safari/WebKit's deferred GC from accumulating stale nodes on persistent buses.
   */
  private autoCleanup(
    source: AudioScheduledSourceNode,
    nodes: AudioNode[]
  ): void {
    source.onended = () => {
      source.onended = null;
      try {
        source.disconnect();
      } catch {
        // Ignore already-disconnected node
      }
      for (let i = 0; i < nodes.length; i++) {
        try {
          nodes[i].disconnect();
        } catch {
          // Ignore already-disconnected node
        }
      }
    };
  }

  public getSpectrumBands(count = 16): number[] {
    if (!this.analyser || !this.spectrumBuf || this.muted) {
      return new Array<number>(count).fill(0);
    }
    this.analyser.getByteFrequencyData(this.spectrumBuf);
    const out: number[] = [];
    const usable = Math.min(this.spectrumBuf.length, count);
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((i / count) * usable);
      out.push(this.spectrumBuf[idx] / 255);
    }
    return out;
  }

  public getEnergyLevel(): number {
    if (!this.analyser || !this.spectrumBuf || this.muted) return 0;
    this.analyser.getByteFrequencyData(this.spectrumBuf);
    let sum = 0;
    const len = Math.min(16, this.spectrumBuf.length);
    for (let i = 0; i < len; i++) sum += this.spectrumBuf[i];
    return sum / (len * 255);
  }

  public configure(volume: number, muted: boolean, bgmEnabled?: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (bgmEnabled !== undefined) {
      this.bgmEnabled = bgmEnabled;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * 0.88,
        this.ctx.currentTime,
        0.012
      );
    }
    if (this.muted || !this.bgmEnabled) {
      this.stopBgmLoop();
    } else if (this.bgmActive && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  public setBgmState(
    active: boolean,
    intensity: 'calm' | 'boss' | 'fever' = 'calm'
  ): void {
    const intensityChanged = this.bgmIntensity !== intensity;
    this.bgmActive = active;
    this.bgmIntensity = intensity;
    if (!active || this.muted || !this.bgmEnabled) {
      this.stopBgmLoop();
      return;
    }
    if (this.bgmTimer === null || intensityChanged) {
      this.stopBgmLoop();
      this.startBgmLoop();
    }
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop(): void {
    if (typeof window === 'undefined' || this.muted || !this.bgmEnabled) return;
    const stepMs =
      this.bgmIntensity === 'boss'
        ? 185
        : this.bgmIntensity === 'fever'
          ? 198
          : 230;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmActive || this.muted || !this.bgmEnabled) {
        this.stopBgmLoop();
        return;
      }
      if (
        typeof document !== 'undefined' &&
        document.hidden
      ) {
        return;
      }
      if (
        !this.ctx ||
        this.ctx.state !== 'running' ||
        !this.bgmBus ||
        !this.wetBus
      ) {
        return;
      }
      this.lastSoundAt = performance.now();
      this.playBgmTick();
    }, stepMs);
  }

  /** Route a node to a destination with zero-allocation static stereo panning */
  private connectPanned(
    _ctx: AudioContext,
    source: AudioNode,
    dest: AudioNode,
    pan: number
  ): void {
    source.connect(this.getPanTarget(dest, pan));
  }

  private playBgmTick(): void {
    if (!this.ctx || !this.bgmBus || !this.wetBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.006;
    const step = this.bgmStep++ % 64;
    const barStep = step % 16;
    const isBoss = this.bgmIntensity === 'boss';
    const isFever = this.bgmIntensity === 'fever';

    // 1. Deep, punchy Taiko Kick (low-end anchor: 50Hz - 130Hz)
    const kickHit =
      barStep === 0 ||
      barStep === 8 ||
      (isFever && (barStep === 6 || barStep === 14)) ||
      (isBoss && (barStep === 4 || barStep === 10 || barStep === 12 || barStep === 14));
    if (kickHit) {
      this.playSoftDrum(
        ctx,
        this.bgmBus,
        barStep === 0 ? 128 : 104,
        46,
        t,
        0.14,
        isBoss ? 0.14 : 0.11
      );
    }

    // 2. Crisp Wooden Rim / Hyoshigi Clack on backbeats (2.6kHz - 3.4kHz)
    const woodHit =
      barStep === 4 ||
      barStep === 12 ||
      ((isBoss || isFever) && barStep === 15);
    if (woodHit) {
      this.playWoodSnap(
        ctx,
        this.bgmBus,
        t,
        isBoss ? 2900 : 2550,
        0.045,
        barStep === 12 ? 0.25 : -0.25
      );
    }

    // 3. Delicate Airy Hi-Hat / Shaker (6.5kHz - 9.5kHz upper spectrum sparkle!)
    if (barStep % 2 === 1 || isBoss || isFever) {
      const accent = barStep % 4 === 2;
      this.playCrispNoise(ctx, this.bgmBus, {
        start: t,
        dur: accent ? 0.042 : 0.022,
        gain: accent ? 0.032 : 0.018,
        filterType: 'highpass',
        freq: accent ? 7200 : 8800,
        q: 0.8,
        attack: 0.002,
        pan: barStep % 4 === 1 ? -0.35 : 0.35,
      });
    }

    // 4. Warm Plucked Bassline (80Hz - 170Hz melodic foundation)
    const bassNote = (isBoss ? BGM_BASS_BOSS : BGM_BASS_CALM)[step];
    if (bassNote) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassNote, t);

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(bassNote, t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isBoss ? 580 : 460, t);
      lp.frequency.exponentialRampToValueAtTime(190, t + 0.22);

      const g = ctx.createGain();
      this.applyEnvelope(g.gain, t, isBoss ? 0.14 : 0.115, 0.006, 0.24);

      osc.connect(lp);
      sub.connect(lp);
      lp.connect(g).connect(this.bgmBus);
      this.autoCleanup(osc, [lp, g]);
      this.autoCleanup(sub, []);
      osc.start(t);
      sub.start(t);
      osc.stop(t + 0.26);
      sub.stop(t + 0.26);
    }

    // 5. Lush Stereo Koto / Harp Arpeggio (mid-range harmonic warmth, alternating L/R)
    const arpNote = BGM_ARP_CALM[step];
    if (arpNote) {
      const pan = step % 4 === 1 ? -0.45 : 0.45;
      this.playCrispPluck(ctx, this.bgmBus, this.wetBus, {
        freq: arpNote,
        start: t,
        dur: 0.26,
        gain: isBoss ? 0.038 : 0.048,
        wetSend: 0.4,
        brightness: 3200,
        pan,
      });
    }

    // 6. Catchy 4-Bar Nintendo-Dojo Lead Melody (crisp marimba-kalimba + airy bell)
    const leadNote = (isBoss ? BGM_LEAD_BOSS : BGM_LEAD_CALM)[step];
    if (leadNote) {
      this.playCrispPluck(ctx, this.bgmBus, this.wetBus, {
        freq: leadNote,
        start: t,
        dur: 0.34,
        gain: isBoss ? 0.078 : 0.068,
        wetSend: 0.45,
        brightness: isBoss ? 4400 : 3800,
        pan: 0.08,
      });
    }

    // 7. Fever Mode Crystalline Celesta Counter-Sparkle (upper air shimmer!)
    if (isFever) {
      const spark = BGM_FEVER_SPARKLE[step];
      if (spark) {
        this.playBellChime(ctx, this.bgmBus, this.wetBus, {
          freq: spark,
          start: t,
          dur: 0.28,
          gain: 0.038,
          wetSend: 0.65,
          pan: step % 8 < 4 ? -0.38 : 0.38,
        });
      }
    }
  }

  private ensureContext(): {
    ctx: AudioContext;
    dry: GainNode;
    punch: GainNode;
    wet: GainNode;
  } | null {
    if (this.muted || typeof window === 'undefined') return null;

    this.hasInteracted = true;
    const now = performance.now();

    if (this.ctx) {
      const state = this.ctx.state as string;
      const safariIdleStale =
        this.isSafari &&
        !this.bgmActive &&
        this.lastSoundAt > 0 &&
        now - this.lastSoundAt > 90_000;
      if (
        this.needsContextReset ||
        state === 'closed' ||
        state === 'interrupted' ||
        safariIdleStale
      ) {
        this.resetContext();
      }
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      const createdCtx = this.ctx;
      createdCtx.onstatechange = () => {
        if ((createdCtx.state as string) === 'interrupted') {
          this.needsContextReset = true;
        }
      };
      const t = this.ctx.currentTime;

      // Zero-extra-latency Nintendo-inspired mastering chain:
      // Avoid DynamicsCompressorNode (each adds ~6ms lookahead) and 2x oversampling
      // so keystroke audio stays razor-sharp and instant.
      // HPF(28Hz) -> Warm Bass(+2.2dB @ 105Hz) -> Gentle Fatigue Tame(-1.3dB @ 3.6kHz)
      // -> Silky Air Shelf(+2.2dB @ 7.8kHz) -> Smooth Top Roll-off(14.5kHz)
      // -> Zero-Latency Soft Clipper -> Master
      const subClean = this.ctx.createBiquadFilter();
      subClean.type = 'highpass';
      subClean.frequency.setValueAtTime(28, t);
      subClean.Q.setValueAtTime(0.7, t);

      const bassWarmth = this.ctx.createBiquadFilter();
      bassWarmth.type = 'lowshelf';
      bassWarmth.frequency.setValueAtTime(105, t);
      bassWarmth.gain.setValueAtTime(2.2, t);

      const gentleMidDip = this.ctx.createBiquadFilter();
      gentleMidDip.type = 'peaking';
      gentleMidDip.frequency.setValueAtTime(3600, t);
      gentleMidDip.Q.setValueAtTime(1.4, t);
      gentleMidDip.gain.setValueAtTime(-1.3, t);

      // Silky high-frequency air & sparkle shelf (makes chimes & plucks feel crisp & open!)
      const airShelf = this.ctx.createBiquadFilter();
      airShelf.type = 'highshelf';
      airShelf.frequency.setValueAtTime(7800, t);
      airShelf.gain.setValueAtTime(2.2, t);

      const topRolloff = this.ctx.createBiquadFilter();
      topRolloff.type = 'lowpass';
      topRolloff.frequency.setValueAtTime(14500, t);
      topRolloff.Q.setValueAtTime(0.6, t);

      const softClip = this.ctx.createWaveShaper();
      softClip.curve = makeSoftClipCurve(1.25);
      softClip.oversample = 'none';

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : this.volume * 0.88,
        t
      );

      // Clean direct SFX bus
      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.setValueAtTime(0.92, t);
      this.dryBus.connect(subClean);

      // Dedicated BGM bus (sits cleanly beneath SFX)
      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.setValueAtTime(0.76, t);
      this.bgmBus.connect(subClean);

      // Crisp punch bus for drums & tactile snaps (zero-latency soft drive)
      const punchDrive = this.ctx.createWaveShaper();
      punchDrive.curve = makeSoftClipCurve(1.55);
      punchDrive.oversample = 'none';
      const punchLp = this.ctx.createBiquadFilter();
      punchLp.type = 'lowpass';
      punchLp.frequency.setValueAtTime(9200, t);
      punchLp.Q.setValueAtTime(0.65, t);

      this.punchBus = this.ctx.createGain();
      this.punchBus.gain.setValueAtTime(0.92, t);
      this.punchBus.connect(punchDrive).connect(punchLp).connect(subClean);

      // Wide Stereo Lush Room Ambience (Left 48ms + Right 74ms taps, bright & silky up to 5.4kHz)
      this.wetBus = this.ctx.createGain();
      this.wetBus.gain.setValueAtTime(0.26, t);

      const tapL = this.ctx.createDelay(0.25);
      tapL.delayTime.setValueAtTime(0.048, t);
      const tapR = this.ctx.createDelay(0.25);
      tapR.delayTime.setValueAtTime(0.074, t);

      const wetLpL = this.ctx.createBiquadFilter();
      wetLpL.type = 'lowpass';
      wetLpL.frequency.setValueAtTime(5400, t);

      const wetLpR = this.ctx.createBiquadFilter();
      wetLpR.type = 'lowpass';
      wetLpR.frequency.setValueAtTime(4800, t);

      const fbL = this.ctx.createGain();
      fbL.gain.setValueAtTime(0.2, t);
      const fbR = this.ctx.createGain();
      fbR.gain.setValueAtTime(0.2, t);

      this.wetBus.connect(tapL).connect(wetLpL);
      this.wetBus.connect(tapR).connect(wetLpR);

      // Cross-feedback stereo ping-pong shimmer
      wetLpL.connect(fbL).connect(tapR);
      wetLpR.connect(fbR).connect(tapL);

      if (typeof this.ctx.createStereoPanner === 'function') {
        const wetPanL = this.ctx.createStereoPanner();
        wetPanL.pan.setValueAtTime(-0.65, t);
        wetLpL.connect(wetPanL).connect(subClean);

        const wetPanR = this.ctx.createStereoPanner();
        wetPanR.pan.setValueAtTime(0.65, t);
        wetLpR.connect(wetPanR).connect(subClean);
      } else {
        wetLpL.connect(subClean);
        wetLpR.connect(subClean);
      }

      // Pre-allocate static stereo panner pools on dryBus & bgmBus (zero per-note panner allocations!)
      this.buildPanPool(this.ctx, this.dryBus);
      this.buildPanPool(this.ctx, this.bgmBus);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.72;
      this.spectrumBuf = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );

      subClean
        .connect(bassWarmth)
        .connect(gentleMidDip)
        .connect(airShelf)
        .connect(topRolloff)
        .connect(softClip)
        .connect(this.analyser)
        .connect(this.masterGain)
        .connect(this.ctx.destination);

      // Pre-generate noise buffers once on init so first keystroke never stalls
      this.getNoiseBuffer(this.ctx);
      this.getCrispNoiseBuffer(this.ctx);
    }

    this.lastSoundAt = now;

    if ((this.ctx.state as string) === 'suspended') {
      void this.ctx.resume();
    }

    this.touchKeepAlive(this.ctx);

    return {
      ctx: this.ctx,
      dry: this.dryBus!,
      punch: this.punchBus!,
      wet: this.wetBus!,
    };
  }

  /** Warm pink-tinted noise buffer for body/whooshes */
  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.32);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.996 * b0 + white * 0.032;
      b1 = 0.98 * b1 + white * 0.04;
      b2 = 0.94 * b2 + white * 0.06;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.25) * 1.4));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /** Clean broadband white noise buffer for delicate silky hi-hats & crisp snaps */
  private getCrispNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (
      this.crispNoiseBuffer &&
      this.crispNoiseBuffer.sampleRate === ctx.sampleRate
    ) {
      return this.crispNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.crispNoiseBuffer = buffer;
    return buffer;
  }

  // ---------------------------------------------------------------------------
  // Crisp, Broad-Spectrum Nintendo Synthesis Primitives (all de-clicked!)
  // ---------------------------------------------------------------------------

  private applyEnvelope(
    gainParam: AudioParam,
    start: number,
    peak: number,
    attack: number,
    dur: number
  ): void {
    const safePeak = Math.max(0.0005, peak);
    const safeAtk = Math.max(0.002, attack);
    const end = start + Math.max(safeAtk + 0.01, dur);
    gainParam.setValueAtTime(0.0001, start);
    gainParam.linearRampToValueAtTime(safePeak, start + safeAtk);
    gainParam.exponentialRampToValueAtTime(0.0001, end);
  }

  /** Crisp wooden/jade marimba-kalimba pluck with bright fast mallet transient */
  private playCrispPluck(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    opts: {
      freq: number;
      start: number;
      dur: number;
      gain: number;
      wetSend?: number;
      brightness?: number;
      pan?: number;
    }
  ): void {
    const {
      freq,
      start,
      dur,
      gain,
      wetSend = 0.36,
      brightness = 4400,
      pan = 0,
    } = opts;

    // 1. Resonant fundamental body (sine with tight crisp pitch-drop)
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(freq * 1.018, start);
    body.frequency.exponentialRampToValueAtTime(freq, start + 0.011);

    const bodyG = ctx.createGain();
    this.applyEnvelope(bodyG.gain, start, gain, 0.0025, dur);
    body.connect(bodyG);
    this.connectPanned(ctx, bodyG, dry, pan);

    const cleanupBody: AudioNode[] = [bodyG];
    if (wetSend > 0) {
      const ws = ctx.createGain();
      ws.gain.setValueAtTime(wetSend, start);
      bodyG.connect(ws).connect(wet);
      cleanupBody.push(ws);
    }

    this.autoCleanup(body, cleanupBody);
    body.start(start);
    body.stop(start + dur + 0.02);

    // 2. Crisp 2nd harmonic (gives acoustic clarity & definition)
    if (freq * 2 <= 5200) {
      const h2 = ctx.createOscillator();
      h2.type = 'triangle';
      h2.frequency.setValueAtTime(freq * 2, start);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(brightness, 6000), start);

      const h2G = ctx.createGain();
      const h2Dur = Math.min(dur * 0.45, 0.095);
      this.applyEnvelope(h2G.gain, start, gain * 0.34, 0.002, h2Dur);
      h2.connect(lp).connect(h2G);
      this.connectPanned(ctx, h2G, dry, pan);
      this.autoCleanup(h2, [lp, h2G]);
      h2.start(start);
      h2.stop(start + h2Dur + 0.015);
    }

    // 3. Signature Nintendo xylophone/marimba "mallet ping" (4x harmonic, ultra-fast 24ms decay -> crisp "清脆"!)
    const malletHz = freq * 4;
    if (malletHz <= 7200) {
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(malletHz, start);
      const pingG = ctx.createGain();
      this.applyEnvelope(pingG.gain, start, gain * 0.22, 0.002, 0.026);
      ping.connect(pingG);
      this.connectPanned(ctx, pingG, dry, pan);
      this.autoCleanup(ping, [pingG]);
      ping.start(start);
      ping.stop(start + 0.036);
    }
  }

  /** Crystalline Zelda / Mario Galaxy glockenspiel bell (sparkling upper air up to ~6.5kHz) */
  private playBellChime(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    opts: {
      freq: number;
      start: number;
      dur: number;
      gain: number;
      wetSend?: number;
      pan?: number;
    }
  ): void {
    const { freq, start, dur, gain, wetSend = 0.65, pan = 0 } = opts;
    const safeFreq = clampSparkleHz(freq, 3150);

    // Pure crystalline fundamental
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(safeFreq, start);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, start, gain, 0.003, dur);
    osc.connect(g);
    this.connectPanned(ctx, g, dry, pan);

    const cleanupMain: AudioNode[] = [g];
    if (wetSend > 0) {
      const ws = ctx.createGain();
      ws.gain.setValueAtTime(wetSend, start);
      g.connect(ws).connect(wet);
      cleanupMain.push(ws);
    }

    this.autoCleanup(osc, cleanupMain);
    osc.start(start);
    osc.stop(start + dur + 0.02);

    // Silky octave sparkle (2x partial, extends into 6kHz air smoothly)
    if (safeFreq * 2 <= 6600) {
      const shim = ctx.createOscillator();
      shim.type = 'sine';
      shim.frequency.setValueAtTime(safeFreq * 2, start);
      const sg = ctx.createGain();
      const sDur = Math.min(dur * 0.55, 0.16);
      this.applyEnvelope(sg.gain, start, gain * 0.24, 0.002, sDur);
      shim.connect(sg);
      this.connectPanned(ctx, sg, dry, pan);
      sg.connect(wet);
      this.autoCleanup(shim, [sg]);
      shim.start(start);
      shim.stop(start + sDur + 0.018);
    }

    // Tiny crystal-chime 3x transient sparkle (18ms, gives glass/starlight crispness)
    if (safeFreq * 3 <= 8800) {
      const glint = ctx.createOscillator();
      glint.type = 'sine';
      glint.frequency.setValueAtTime(safeFreq * 3, start);
      const gg = ctx.createGain();
      this.applyEnvelope(gg.gain, start, gain * 0.1, 0.002, 0.032);
      glint.connect(gg);
      this.connectPanned(ctx, gg, dry, -pan * 0.5);
      this.autoCleanup(glint, [gg]);
      glint.start(start);
      glint.stop(start + 0.042);
    }
  }

  /** Crisp, lively Nintendo synth voice (bright filtered triangle + detuned saw pair) */
  private playBrightSynth(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    opts: {
      freq: number;
      start: number;
      dur: number;
      gain: number;
      cutoffStart?: number;
      cutoffEnd?: number;
      attack?: number;
      wetSend?: number;
      detuneCents?: number;
      pan?: number;
    }
  ): void {
    const {
      freq,
      start,
      dur,
      gain,
      cutoffStart = 3800,
      cutoffEnd = 950,
      attack = 0.004,
      wetSend = 0.36,
      detuneCents = 7,
      pan = 0,
    } = opts;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(cutoffStart, 5400), start);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(280, cutoffEnd),
      start + dur
    );
    filter.Q.setValueAtTime(1.1, start);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, start, gain, attack, dur);

    filter.connect(g);
    this.connectPanned(ctx, g, dry, pan);
    const cleanupNodes: AudioNode[] = [filter, g];
    if (wetSend > 0) {
      const ws = ctx.createGain();
      ws.gain.setValueAtTime(wetSend, start);
      g.connect(ws).connect(wet);
      cleanupNodes.push(ws);
    }

    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, start);
    tri.connect(filter);
    this.autoCleanup(tri, cleanupNodes);
    tri.start(start);
    tri.stop(start + dur + 0.02);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, start);
    saw.detune.setValueAtTime(detuneCents, start);
    const sawLevel = ctx.createGain();
    sawLevel.gain.setValueAtTime(0.36, start);
    saw.connect(sawLevel).connect(filter);
    this.autoCleanup(saw, [sawLevel]);
    saw.start(start);
    saw.stop(start + dur + 0.02);
  }

  /** Round, punchy taiko/tom drum body */
  private playSoftDrum(
    ctx: AudioContext,
    dest: AudioNode,
    startFreq: number,
    endFreq: number,
    start: number,
    dur: number,
    gain: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, start);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(30, endFreq),
      start + dur * 0.8
    );

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, start, gain, 0.0025, dur);
    osc.connect(g).connect(dest);
    this.autoCleanup(osc, [g]);
    osc.start(start);
    osc.stop(start + dur + 0.015);
  }

  /** Crisp wooden hyoshigi / rim-snap (gives clean upper-mid articulation) */
  private playWoodSnap(
    ctx: AudioContext,
    dest: AudioNode,
    start: number,
    freq: number,
    gain: number,
    pan = 0
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.15, start);
    osc.frequency.exponentialRampToValueAtTime(freq, start + 0.012);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, start, gain, 0.002, 0.028);
    osc.connect(g);
    this.connectPanned(ctx, g, dest, pan);
    this.autoCleanup(osc, [g]);
    osc.start(start);
    osc.stop(start + 0.036);
  }

  /** Controlled filtered pink-noise transient (for sweeps, wind, impacts) */
  private playFilteredNoise(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      start: number;
      dur: number;
      gain: number;
      filterType: BiquadFilterType;
      freq: number;
      freqEnd?: number;
      q?: number;
      attack?: number;
      pan?: number;
    }
  ): void {
    const {
      start,
      dur,
      gain,
      filterType,
      freq,
      freqEnd,
      q = 1.4,
      attack = 0.0025,
      pan = 0,
    } = opts;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, start);
    if (freqEnd !== undefined) {
      flt.frequency.exponentialRampToValueAtTime(
        Math.max(80, freqEnd),
        start + dur
      );
    }
    flt.Q.setValueAtTime(q, start);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, start, gain, attack, dur);

    src.connect(flt).connect(g);
    this.connectPanned(ctx, g, dest, pan);
    this.autoCleanup(src, [flt, g]);
    src.start(start);
    src.stop(start + dur + 0.015);
  }

  /** Crisp broadband white-noise transient (for airy hi-hats & crisp attack clicks) */
  private playCrispNoise(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      start: number;
      dur: number;
      gain: number;
      filterType: BiquadFilterType;
      freq: number;
      q?: number;
      attack?: number;
      pan?: number;
    }
  ): void {
    const {
      start,
      dur,
      gain,
      filterType,
      freq,
      q = 1.0,
      attack = 0.002,
      pan = 0,
    } = opts;
    const src = ctx.createBufferSource();
    src.buffer = this.getCrispNoiseBuffer(ctx);

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, start);
    flt.Q.setValueAtTime(q, start);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, start, gain, attack, dur);

    src.connect(flt).connect(g);
    this.connectPanned(ctx, g, dest, pan);
    this.autoCleanup(src, [flt, g]);
    src.start(start);
    src.stop(start + dur + 0.015);
  }

  // ---------------------------------------------------------------------------
  // Public Sound Effects (Crisp, Musical, Wide-Spectrum Nintendo Design)
  // ---------------------------------------------------------------------------

  /** Nintendo Switch-style crisp, bright wooden-glass UI pop */
  public playUiTick(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry } = audio;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(1120, t + 0.022);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, t, 0.16, 0.002, 0.036);
    osc.connect(g).connect(dry);
    this.autoCleanup(osc, [g]);
    osc.start(t);
    osc.stop(t + 0.045);

    // Crisp wood-glass micro-click
    this.playWoodSnap(ctx, dry, t, 2600, 0.075);
    this.playCrispNoise(ctx, dry, {
      start: t,
      dur: 0.014,
      gain: 0.035,
      filterType: 'highpass',
      freq: 5200,
    });
  }

  /** Key 1: Crisp, snappy Switch-click + bright pentatonic wood/jade pluck */
  public playKey1(combo = 0): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime;

    // 1. Tight tactile bass tap (low end)
    this.playSoftDrum(ctx, punch, 265, 110, t, 0.044, 0.21);

    // 2. Crisp wooden click + airy micro-snap (high-mid & air clarity)
    this.playWoodSnap(ctx, dry, t, 2450, 0.085);
    this.playCrispNoise(ctx, dry, {
      start: t,
      dur: 0.018,
      gain: 0.045,
      filterType: 'bandpass',
      freq: 4800,
      q: 1.5,
    });

    // 3. Bright pentatonic kalimba/marimba pluck
    const noteHz =
      KEY1_SCALE_HZ[
        Math.min(
          KEY1_SCALE_HZ.length - 1,
          Math.floor(combo / 3) % KEY1_SCALE_HZ.length
        )
      ];
    this.playCrispPluck(ctx, dry, wet, {
      freq: noteHz,
      start: t,
      dur: 0.105,
      gain: 0.17,
      wetSend: 0.28,
      brightness: 4400,
      pan: -0.12,
    });
  }

  /** Key 2 / Strike Completion: Full-Spectrum Crisp Impact + Musical Combo Climb + Crystal Star Sparkle */
  public playKey2Complete(combo: number, rating: Rating, rtMs?: number): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime;

    const noteIdx = Math.max(0, combo) % COMBO_MELODY_HZ.length;
    const freq = COMBO_MELODY_HZ[noteIdx];
    const isPerfect = rating === 'perfect';
    const isGodspeed = isPerfect && rtMs !== undefined && rtMs <= 480;

    // 1. Deep, tight Nintendo impact bounce (50Hz - 200Hz)
    this.playSoftDrum(
      ctx,
      punch,
      isPerfect || combo >= 10 ? 195 : 172,
      52,
      t,
      0.11,
      isPerfect || combo >= 10 ? 0.3 : 0.24
    );

    // 2. Crisp transient snap (woodblock + airy shimmer burst)
    this.playWoodSnap(ctx, punch, t, isPerfect ? 2800 : 2300, 0.11);
    this.playCrispNoise(ctx, punch, {
      start: t,
      dur: 0.028,
      gain: 0.07,
      filterType: 'bandpass',
      freq: 4600,
      q: 1.3,
    });

    // 3. Primary Musical Voice: Crisp Marimba/Koto + Bright Filtered Synth
    this.playCrispPluck(ctx, dry, wet, {
      freq,
      start: t,
      dur: 0.25,
      gain: 0.22,
      wetSend: 0.4,
      brightness: isPerfect ? 5200 : 4000,
      pan: 0.08,
    });

    this.playBrightSynth(ctx, dry, wet, {
      freq,
      start: t,
      dur: 0.21,
      gain: 0.13,
      cutoffStart: isPerfect ? 4200 : 3000,
      cutoffEnd: 880,
      attack: 0.004,
      wetSend: 0.3,
      detuneCents: 7,
      pan: -0.08,
    });

    // 4. Harmonic Combo Bloom (broadens low & upper-mid spectrum as combo rises)
    if (combo >= 10) {
      this.playCrispPluck(ctx, dry, wet, {
        freq: clampSparkleHz(freq * 1.5, 2200),
        start: t + 0.006,
        dur: 0.2,
        gain: 0.1,
        wetSend: 0.45,
        brightness: 4600,
        pan: 0.28,
      });
    }

    if (combo >= 25 && combo % 2 === 0) {
      this.playSoftDrum(
        ctx,
        punch,
        Math.max(65, freq * 0.25),
        Math.max(46, freq * 0.24),
        t,
        0.14,
        0.17
      );
    }

    if (combo >= 50) {
      this.playBrightSynth(ctx, dry, wet, {
        freq: Math.max(130, freq * 0.5),
        start: t,
        dur: 0.19,
        gain: 0.11,
        cutoffStart: 1500,
        cutoffEnd: 460,
        wetSend: 0.22,
      });
    }

    // 5. PERFECT / GODSPEED Crystal Star-Bit Sparkle (wide stereo, crisp & airy!)
    if (isGodspeed) {
      const pans = [-0.42, 0.0, 0.42];
      [1.5, 2.0, 2.5].forEach((mult, idx) => {
        const off = 0.01 + idx * 0.025;
        this.playBellChime(ctx, dry, wet, {
          freq: clampSparkleHz(freq * mult, 3150),
          start: t + off,
          dur: 0.26,
          gain: 0.115,
          wetSend: 0.72,
          pan: pans[idx],
        });
      });
    } else if (isPerfect) {
      [
        { mult: 1.5, offset: 0.01, pan: -0.3 },
        { mult: 2.0, offset: 0.038, pan: 0.3 },
      ].forEach(({ mult, offset, pan }) => {
        this.playBellChime(ctx, dry, wet, {
          freq: clampSparkleHz(freq * mult, 2950),
          start: t + offset,
          dur: 0.24,
          gain: 0.115,
          wetSend: 0.65,
          pan,
        });
      });
    }

    // 6. Every 5th Hit: Crisp rim-accent + major 3rd bell shimmer
    if (combo > 0 && combo % 5 === 0) {
      this.playCrispNoise(ctx, dry, {
        start: t + 0.008,
        dur: 0.048,
        gain: 0.065,
        filterType: 'highpass',
        freq: 5600,
        pan: 0.25,
      });
      this.playBellChime(ctx, dry, wet, {
        freq: clampSparkleHz(freq * 1.25, 2600),
        start: t + 0.014,
        dur: 0.28,
        gain: 0.095,
        wetSend: 0.65,
        pan: -0.25,
      });
    }
  }

  /** Crisp, clear Nintendo wooden "bonk-boop" miss */
  public playMiss(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime;

    this.playSoftDrum(ctx, punch, 155, 65, t, 0.11, 0.26);

    const notes = [
      { f0: 311.13, f1: 277.18, off: 0, dur: 0.082 },
      { f0: 246.94, f1: 196.0, off: 0.066, dur: 0.13 },
    ];
    notes.forEach(({ f0, f1, off, dur }) => {
      const st = t + off;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, st);
      osc.frequency.exponentialRampToValueAtTime(f1, st + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1050, st);

      const g = ctx.createGain();
      this.applyEnvelope(g.gain, st, 0.2, 0.004, dur);

      osc.connect(lp).connect(g);
      g.connect(dry);
      const ws = ctx.createGain();
      ws.gain.setValueAtTime(0.22, st);
      g.connect(ws).connect(wet);

      this.autoCleanup(osc, [lp, g, ws]);
      osc.start(st);
      osc.stop(st + dur + 0.02);
    });
  }

  /** Expressive descending Nintendo combo-break slide */
  public playComboBreak(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [392.0, 329.63, 246.94].forEach((freq, idx) => {
      const st = t + idx * 0.062;
      const dur = idx === 2 ? 0.22 : 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, st + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, st);

      const g = ctx.createGain();
      this.applyEnvelope(g.gain, st, 0.18, 0.004, dur);
      osc.connect(lp).connect(g);
      g.connect(dry);
      const ws = ctx.createGain();
      ws.gain.setValueAtTime(0.32, st);
      g.connect(ws).connect(wet);

      this.autoCleanup(osc, [lp, g, ws]);
      osc.start(st);
      osc.stop(st + dur + 0.02);
    });
  }

  /** Bright, uplifting Nintendo stage-start jingle (wide stereo flourish) */
  public playGameStart(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 155, 48, t, 0.2, 0.28);

    const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const st = t + 0.028 + idx * 0.04;
      const isLast = idx === notes.length - 1;
      const pan = (idx / (notes.length - 1)) * 0.7 - 0.35;
      this.playCrispPluck(ctx, dry, wet, {
        freq,
        start: st,
        dur: isLast ? 0.44 : 0.19,
        gain: isLast ? 0.2 : 0.15,
        wetSend: 0.48,
        brightness: 4800,
        pan,
      });
      if (isLast) {
        this.playBellChime(ctx, dry, wet, {
          freq: freq * 2,
          start: st + 0.008,
          dur: 0.5,
          gain: 0.12,
          wetSend: 0.78,
          pan: 0,
        });
      }
    });
  }

  /** Radiant Mario Kart / Smash style power-up activation shimmer */
  public playOverdriveEnter(tier: 1 | 2 | 3): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    const base = tier === 3 ? 523.25 : tier === 2 ? 440.0 : 392.0;

    this.playSoftDrum(ctx, punch, 155, 44, t, 0.2, 0.26);

    this.playFilteredNoise(ctx, wet, {
      start: t,
      dur: 0.22,
      gain: 0.14,
      filterType: 'bandpass',
      freq: 480,
      freqEnd: 4200,
      q: 1.5,
      attack: 0.018,
    });

    const ratios =
      tier === 3 ? [1, 1.25, 1.5, 1.875, 2.25] : [1, 1.25, 1.5, 2.0];
    ratios.forEach((mult, idx) => {
      const st = t + 0.018 + idx * 0.036;
      const hz = clampSparkleHz(base * mult, 2200);
      const pan = (idx / (ratios.length - 1)) * 0.8 - 0.4;
      this.playBrightSynth(ctx, dry, wet, {
        freq: hz,
        start: st,
        dur: 0.34,
        gain: 0.14,
        cutoffStart: 4000,
        cutoffEnd: 1100,
        wetSend: 0.55,
        pan,
      });
      this.playBellChime(ctx, dry, wet, {
        freq: clampSparkleHz(hz * 2, 3150),
        start: st + 0.006,
        dur: 0.34,
        gain: 0.095,
        wetSend: 0.75,
        pan: -pan,
      });
    });
  }

  /** Zelda fairy-style delicate crystal hint chime */
  public playHint(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [880.0, 659.25].forEach((freq, idx) => {
      this.playBellChime(ctx, dry, wet, {
        freq,
        start: t + idx * 0.052,
        dur: 0.22,
        gain: 0.13,
        wetSend: 0.68,
        pan: idx === 0 ? -0.22 : 0.22,
      });
    });
  }

  /** Joyful Mario 1-UP inspired crisp pentatonic milestone flourish */
  public playComboMilestone(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const st = t + i * 0.042;
      const isLast = i === 3;
      const pan = (i / 3) * 0.6 - 0.3;
      this.playCrispPluck(ctx, dry, wet, {
        freq,
        start: st,
        dur: isLast ? 0.38 : 0.19,
        gain: 0.17,
        wetSend: 0.48,
        brightness: 5000,
        pan,
      });
      this.playBellChime(ctx, dry, wet, {
        freq: isLast ? freq * 2 : freq,
        start: st + 0.004,
        dur: isLast ? 0.46 : 0.24,
        gain: 0.11,
        wetSend: 0.75,
        pan: -pan * 0.5,
      });
    });
  }

  /** Sparkling level-up / tier-up chime */
  public playTierUp(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [587.33, 739.99, 880.0, 1174.66].forEach((freq, i) => {
      const st = t + i * 0.05;
      const isLast = i === 3;
      const pan = (i / 3) * 0.64 - 0.32;
      this.playCrispPluck(ctx, dry, wet, {
        freq,
        start: st,
        dur: isLast ? 0.4 : 0.2,
        gain: 0.16,
        wetSend: 0.52,
        pan,
      });
      this.playBellChime(ctx, dry, wet, {
        freq: isLast ? freq * 2 : freq,
        start: st + 0.005,
        dur: isLast ? 0.48 : 0.26,
        gain: 0.11,
        wetSend: 0.78,
        pan: -pan * 0.5,
      });
    });
  }

  /** Zelda treasure / secret-discovered crystal harp unlock motif */
  public playUnlock(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [392.0, 440.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const st = t + i * 0.052;
      const isLast = i === 4;
      const pan = (i / 4) * 0.7 - 0.35;
      this.playCrispPluck(ctx, dry, wet, {
        freq,
        start: st,
        dur: isLast ? 0.46 : 0.22,
        gain: 0.16,
        wetSend: 0.52,
        pan,
      });
      if (isLast) {
        this.playBellChime(ctx, dry, wet, {
          freq: freq * 2,
          start: st + 0.008,
          dur: 0.52,
          gain: 0.13,
          wetSend: 0.82,
        });
      }
    });
  }

  /** Kirby / Mario stage-clear celebratory mini-fanfare */
  public playWaveClear(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 135, 50, t, 0.16, 0.22);

    const melody = [392.0, 440.0, 523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      const st = t + i * 0.05;
      const isLast = i === melody.length - 1;
      const pan = (i / (melody.length - 1)) * 0.7 - 0.35;
      this.playBrightSynth(ctx, dry, wet, {
        freq,
        start: st,
        dur: isLast ? 0.48 : 0.19,
        gain: isLast ? 0.18 : 0.13,
        cutoffStart: 4200,
        cutoffEnd: 1200,
        wetSend: 0.5,
        pan,
      });
      this.playBellChime(ctx, dry, wet, {
        freq: isLast ? freq * 2 : freq,
        start: st + 0.005,
        dur: isLast ? 0.52 : 0.22,
        gain: 0.095,
        wetSend: 0.72,
        pan: -pan * 0.5,
      });
    });
  }

  /** Star Fox / Splatoon crisp target-lock chirp */
  public playMeteorLock(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.exponentialRampToValueAtTime(1420, t + 0.038);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, t, 0.16, 0.0025, 0.062);
    osc.connect(g);
    g.connect(dry);
    const ws = ctx.createGain();
    ws.gain.setValueAtTime(0.38, t);
    g.connect(ws).connect(wet);

    this.autoCleanup(osc, [g, ws]);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  /** Crisp retro-modern pew zap */
  public playLaser(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1320, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.105);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3800, t);
    lp.frequency.exponentialRampToValueAtTime(750, t + 0.105);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, t, 0.22, 0.003, 0.12);
    osc.connect(lp).connect(g);
    g.connect(dry);
    const ws = ctx.createGain();
    ws.gain.setValueAtTime(0.32, t);
    g.connect(ws).connect(wet);

    this.autoCleanup(osc, [lp, g, ws]);
    osc.start(t);
    osc.stop(t + 0.135);
  }

  /** Elastic Smash-Bros style crystal shield deflection */
  public playShieldHit(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 195, 56, t, 0.22, 0.32);
    this.playBellChime(ctx, dry, wet, {
      freq: 1046.5,
      start: t,
      dur: 0.22,
      gain: 0.12,
      wetSend: 0.65,
    });
  }

  /** Clean, wide-spectrum energy burst */
  public playOverdriveBlast(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 180, 40, t, 0.3, 0.32);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.42);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.exponentialRampToValueAtTime(680, t + 0.42);

    const g = ctx.createGain();
    this.applyEnvelope(g.gain, t, 0.22, 0.006, 0.44);
    osc.connect(lp).connect(g);
    g.connect(dry);
    const ws = ctx.createGain();
    ws.gain.setValueAtTime(0.48, t);
    g.connect(ws).connect(wet);

    this.autoCleanup(osc, [lp, g, ws]);
    osc.start(t);
    osc.stop(t + 0.46);
  }

  /** Mario Kart new-record sparkling crystal bell cascade */
  public playRecordBreak(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [783.99, 987.77, 1174.66, 1567.98].forEach((freq, i) => {
      const pan = (i / 3) * 0.7 - 0.35;
      this.playBellChime(ctx, dry, wet, {
        freq,
        start: t + i * 0.038,
        dur: i === 3 ? 0.46 : 0.24,
        gain: 0.14,
        wetSend: 0.75,
        pan,
      });
    });
  }

  /** Crisp harp-like upward wave sweep */
  public playKeyWave(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [523.25, 659.25, 1046.5].forEach((freq, idx) => {
      this.playCrispPluck(ctx, dry, wet, {
        freq,
        start: t + idx * 0.03,
        dur: 0.19,
        gain: 0.13,
        wetSend: 0.48,
        pan: (idx - 1) * 0.3,
      });
    });
  }

  /** Cinematic Zelda/Smash boss entrance horn + crisp double taiko */
  public playBossWarning(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [110.0, 164.81, 220.0].forEach((freq, idx) => {
      this.playBrightSynth(ctx, dry, wet, {
        freq,
        start: t,
        dur: 0.62,
        gain: idx === 2 ? 0.1 : 0.15,
        cutoffStart: 1300,
        cutoffEnd: 380,
        attack: 0.04,
        wetSend: 0.48,
        detuneCents: idx === 1 ? 6 : -5,
        pan: idx === 0 ? -0.2 : idx === 1 ? 0.2 : 0,
      });
    });

    [0, 0.17].forEach((offset, idx) => {
      this.playSoftDrum(
        ctx,
        punch,
        idx === 0 ? 145 : 168,
        42,
        t + offset,
        0.24,
        0.34
      );
      this.playWoodSnap(ctx, punch, t + offset, 2100, 0.09);
    });
  }

  /** Triumphant Boss KO boom + Heroic Nintendo Brass & Crystal Fanfare */
  public playBossKo(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 160, 34, t, 0.36, 0.36);

    this.playFilteredNoise(ctx, punch, {
      start: t,
      dur: 0.22,
      gain: 0.18,
      filterType: 'bandpass',
      freq: 2200,
      freqEnd: 420,
      q: 1.2,
      attack: 0.004,
    });

    this.playBrightSynth(ctx, dry, wet, {
      freq: 130.81,
      start: t + 0.08,
      dur: 0.68,
      gain: 0.16,
      cutoffStart: 950,
      cutoffEnd: 320,
      attack: 0.018,
      wetSend: 0.32,
    });

    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, idx) => {
      const st = t + 0.08 + idx * 0.075;
      const isLast = idx === fanfare.length - 1;
      const dur = isLast ? 0.56 : 0.2;
      const pan = (idx / 3) * 0.6 - 0.3;
      this.playBrightSynth(ctx, dry, wet, {
        freq,
        start: st,
        dur,
        gain: isLast ? 0.2 : 0.15,
        cutoffStart: 4200,
        cutoffEnd: 1200,
        attack: 0.008,
        wetSend: 0.52,
        pan,
      });
      this.playBellChime(ctx, dry, wet, {
        freq: isLast ? freq * 2 : freq,
        start: st + 0.006,
        dur: dur + 0.1,
        gain: isLast ? 0.13 : 0.09,
        wetSend: 0.78,
        pan: -pan * 0.5,
      });
    });
  }

  /** Cozy Animal Crossing / Zelda harp-rolled completion chord */
  public playSessionFinish(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, idx) => {
      const st = t + idx * 0.052;
      const pan = (idx / 4) * 0.7 - 0.35;
      this.playCrispPluck(ctx, dry, wet, {
        freq,
        start: st,
        dur: 0.48,
        gain: 0.15,
        wetSend: 0.55,
        pan,
      });
      this.playBellChime(ctx, dry, wet, {
        freq,
        start: st + 0.005,
        dur: 0.55,
        gain: 0.1,
        wetSend: 0.78,
        pan: -pan * 0.5,
      });
    });
  }

  /** Ultimate Tiger Fury: Deep taiko thunder + bright wind swell + Heroic D-major fanfare */
  public playTigerFury(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 180, 36, t, 0.34, 0.36);

    this.playFilteredNoise(ctx, punch, {
      start: t,
      dur: 0.3,
      gain: 0.2,
      filterType: 'bandpass',
      freq: 420,
      freqEnd: 3200,
      q: 1.4,
      attack: 0.014,
    });

    const notes = [293.66, 440.0, 587.33, 739.99, 880.0];
    notes.forEach((freq, idx) => {
      const st = t + 0.02 + idx * 0.035;
      const isTop = idx >= 3;
      const pan = (idx / 4) * 0.7 - 0.35;
      this.playBrightSynth(ctx, dry, wet, {
        freq,
        start: st,
        dur: 0.48,
        gain: isTop ? 0.15 : 0.13,
        cutoffStart: 4200,
        cutoffEnd: 1100,
        attack: 0.006,
        wetSend: 0.55,
        pan,
      });
      if (isTop) {
        this.playBellChime(ctx, dry, wet, {
          freq: freq * 2,
          start: st + 0.008,
          dur: 0.48,
          gain: 0.095,
          wetSend: 0.78,
          pan: -pan * 0.5,
        });
      }
    });
  }

  /** Zelda heart-recovery / fairy heal crystal shimmer */
  public playShieldRepair(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;

    [659.25, 830.61, 987.77, 1318.51].forEach((freq, idx) => {
      const pan = (idx / 3) * 0.6 - 0.3;
      this.playBellChime(ctx, dry, wet, {
        freq,
        start: t + idx * 0.05,
        dur: 0.36,
        gain: 0.135,
        wetSend: 0.78,
        pan,
      });
    });
  }

  public playPreviewSequence(): void {
    this.playKey1(6);
    window.setTimeout(() => this.playKey2Complete(7, 'perfect', 420), 150);
    window.setTimeout(() => this.playComboMilestone(), 420);
  }

  /** Emotional debrief entrance fanfare / comforting cadence by mood */
  public playDebriefIntro(
    mood: 'legendary' | 'victory' | 'close_defeat' | 'gentle_encourage'
  ): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.01;

    if (mood === 'legendary') {
      // Sparkling bright triumphant fanfare (C5-E5-G5-B5-C6-E6) + crisp taiko lift
      this.playSoftDrum(ctx, punch, 175, 48, t, 0.22, 0.24);
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      notes.forEach((freq, idx) => {
        const st = t + idx * 0.068;
        const pan = (idx / (notes.length - 1)) * 0.7 - 0.35;
        this.playBrightSynth(ctx, dry, wet, {
          freq,
          start: st,
          dur: idx === notes.length - 1 ? 0.65 : 0.32,
          gain: idx >= 4 ? 0.13 : 0.105,
          cutoffStart: 4200,
          cutoffEnd: 1400,
          attack: 0.008,
          wetSend: 0.58,
          pan,
        });
        this.playBellChime(ctx, dry, wet, {
          freq: freq * 2,
          start: st + 0.012,
          dur: 0.52,
          gain: 0.075,
          wetSend: 0.8,
          pan: -pan * 0.5,
        });
      });
    } else if (mood === 'victory') {
      // Warm sunlit victory chime (C5-E5-G5-C6)
      this.playSoftDrum(ctx, punch, 155, 52, t, 0.18, 0.18);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const st = t + idx * 0.072;
        const pan = (idx / 3) * 0.55 - 0.275;
        this.playCrispPluck(ctx, dry, wet, {
          freq,
          start: st,
          dur: 0.46,
          gain: 0.135,
          wetSend: 0.55,
          pan,
        });
        this.playBellChime(ctx, dry, wet, {
          freq,
          start: st + 0.01,
          dur: 0.48,
          gain: 0.085,
          wetSend: 0.72,
          pan: -pan * 0.4,
        });
      });
    } else if (mood === 'close_defeat') {
      // Heroic sunset "almost had it!" resolving cadence (A4-F4-G4-C5)
      const notes = [440.0, 349.23, 392.0, 523.25];
      notes.forEach((freq, idx) => {
        const st = t + idx * 0.11;
        const pan = (idx / 3) * 0.44 - 0.22;
        this.playCrispPluck(ctx, dry, wet, {
          freq,
          start: st,
          dur: idx === 3 ? 0.62 : 0.36,
          gain: 0.115,
          wetSend: 0.62,
          brightness: 2600,
          pan,
        });
        if (idx === 3) {
          this.playBellChime(ctx, dry, wet, {
            freq: 659.25,
            start: st + 0.02,
            dur: 0.55,
            gain: 0.065,
            wetSend: 0.78,
            pan: 0.15,
          });
        }
      });
    } else {
      // Cozy comforting music-box encouragement (E4-D4-C4-G4)
      const notes = [329.63, 293.66, 261.63, 392.0];
      notes.forEach((freq, idx) => {
        const st = t + idx * 0.125;
        const pan = (idx / 3) * 0.36 - 0.18;
        this.playBellChime(ctx, dry, wet, {
          freq,
          start: st,
          dur: idx === 3 ? 0.68 : 0.42,
          gain: 0.095,
          wetSend: 0.78,
          pan,
        });
      });
    }
  }

  /** Subtle rising pitch tick while debrief counters & bars roll up */
  public playDebriefTick(progress: number): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry } = audio;
    const t = ctx.currentTime + 0.002;
    const clamped = Math.max(0, Math.min(1, progress));
    this.playWoodSnap(ctx, dry, t, 1850 + clamped * 1100, 0.045);
  }

  /** Satisfying stamp thud + sparkle when the final grade badge slams in */
  public playDebriefGradeStamp(tier: 'high' | 'mid' | 'low'): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, punch, wet } = audio;
    const t = ctx.currentTime + 0.002;

    this.playSoftDrum(ctx, punch, 195, 58, t, 0.18, 0.25);
    this.playWoodSnap(ctx, punch, t, 2400, 0.085);

    const chord =
      tier === 'high'
        ? [783.99, 987.77, 1174.66, 1567.98]
        : tier === 'mid'
          ? [523.25, 659.25, 783.99]
          : [440.0, 523.25];
    chord.forEach((freq, idx) => {
      this.playBellChime(ctx, dry, wet, {
        freq,
        start: t + 0.015 + idx * 0.032,
        dur: 0.46,
        gain: tier === 'high' ? 0.095 : 0.075,
        wetSend: 0.76,
        pan: (idx - (chord.length - 1) / 2) * 0.22,
      });
    });
  }

  /** Warm rising chime when the rank progress bar surges forward */
  public playDebriefBarFill(rankUp: boolean): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, dry, wet } = audio;
    const t = ctx.currentTime + 0.002;
    const notes = rankUp
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.playBellChime(ctx, dry, wet, {
        freq,
        start: t + idx * 0.045,
        dur: rankUp ? 0.55 : 0.34,
        gain: rankUp ? 0.105 : 0.068,
        wetSend: 0.74,
        pan: (idx / Math.max(1, notes.length - 1)) * 0.5 - 0.25,
      });
    });
  }
}

export const soundEngine = new SoundEngine();
