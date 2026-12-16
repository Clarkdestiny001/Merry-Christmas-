// Zero-404 procedural Web Audio API cozy fireplace crackle & warm hearth rumble synthesizer.

export class FireplaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crackleTimerId: number | null = null;
  private playing = false;
  private noiseBuffer: AudioBuffer | null = null;
  private rumbleSource: AudioBufferSourceNode | null = null;
  private flameSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;

  public isPlaying(): boolean {
    return this.playing;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      // Generate a 4-second brown/pink-tinted noise loop for seamless hearth ambience
      const length = this.ctx.sampleRate * 4;
      const buffer = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.03 * white) / 1.03;
          data[i] = lastOut * 3.2;
        }
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private startAmbientLayers(ctx: AudioContext): void {
    if (!this.masterGain || !this.noiseBuffer) return;

    this.stopAmbientLayers();

    // 1. Deep cozy hearth bass rumble
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.noiseBuffer;
    rumbleSrc.loop = true;

    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 115;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.48;

    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(this.masterGain);
    rumbleSrc.start();
    this.rumbleSource = rumbleSrc;

    // 2. Soft mid-low flame breath with gentle LFO sway
    const flameSrc = ctx.createBufferSource();
    flameSrc.buffer = this.noiseBuffer;
    flameSrc.loop = true;

    const flameFilter = ctx.createBiquadFilter();
    flameFilter.type = 'bandpass';
    flameFilter.frequency.value = 340;
    flameFilter.Q.value = 0.75;

    const flameGain = ctx.createGain();
    flameGain.gain.value = 0.16;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.28;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.055;
    lfo.connect(lfoGain);
    lfoGain.connect(flameGain.gain);
    lfo.start();
    this.lfoOsc = lfo;

    flameSrc.connect(flameFilter);
    flameFilter.connect(flameGain);
    flameGain.connect(this.masterGain);
    flameSrc.start(0, 1.2);
    this.flameSource = flameSrc;
  }

  private stopAmbientLayers(): void {
    try {
      this.rumbleSource?.stop();
      this.rumbleSource?.disconnect();
    } catch {
      // ignore if already stopped
    }
    try {
      this.flameSource?.stop();
      this.flameSource?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.lfoOsc?.stop();
      this.lfoOsc?.disconnect();
    } catch {
      // ignore
    }
    this.rumbleSource = null;
    this.flameSource = null;
    this.lfoOsc = null;
  }

  private scheduleCrackle = (): void => {
    if (!this.playing || !this.ctx || !this.masterGain) return;

    const burstCount = Math.random() > 0.65 ? 2 : 1;
    for (let i = 0; i < burstCount; i++) {
      const delay = i * (0.025 + Math.random() * 0.055);
      this.triggerSinglePop(this.ctx.currentTime + delay);
    }

    const nextInterval = 85 + Math.random() * 290;
    this.crackleTimerId = window.setTimeout(this.scheduleCrackle, nextInterval);
  };

  private triggerSinglePop(time: number): void {
    if (!this.ctx || !this.masterGain) return;

    const dur = 0.018 + Math.random() * 0.032;
    const sampleCount = Math.floor(this.ctx.sampleRate * dur);
    const popBuffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = popBuffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.pow(1 - i / sampleCount, 2.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = popBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400 + Math.random() * 3400, time);
    filter.Q.setValueAtTime(1.4 + Math.random() * 2.2, time);

    const panner = this.ctx.createStereoPanner();
    // Subtle left-biased spatialization matching the hearth glow on the left
    panner.pan.setValueAtTime(-0.55 + Math.random() * 0.5, time);

    const gain = this.ctx.createGain();
    const peak = 0.08 + Math.random() * 0.18;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);

    src.start(time);
    src.stop(time + dur + 0.01);
  }

  public async play(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.playing) return;

    this.playing = true;
    this.startAmbientLayers(ctx);

    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.55, ctx.currentTime, 0.25);
    }

    this.scheduleCrackle();
  }

  public pause(): void {
    this.playing = false;
    if (this.crackleTimerId !== null) {
      window.clearTimeout(this.crackleTimerId);
      this.crackleTimerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
    }
    window.setTimeout(() => {
      if (!this.playing) {
        this.stopAmbientLayers();
      }
    }, 320);
  }

  public async toggle(): Promise<boolean> {
    if (this.playing) {
      this.pause();
      return false;
    }
    await this.play();
    return true;
  }

  public dispose(): void {
    this.pause();
    this.stopAmbientLayers();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
