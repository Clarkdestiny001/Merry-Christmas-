// Custom holiday soundtrack player with boosted loudness, seamless auto-replay,
// and subtle celesta sparkle chimes for interactive tree moments.

const CHRISTMAS_TRACK_URL =
  '/assets/aistudio/05af92f5d460a7a229743c80c128a2f7_20261218_154111_20261218_154221_c3c519f2.mp3';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ChristmasMusicEngine {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private boostGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private playing = false;
  private disposed = false;

  public isPlaying(): boolean {
    return this.playing;
  }

  private onTrackEnded = (): void => {
    if (!this.playing || !this.audio || this.disposed) return;
    this.audio.currentTime = 0;
    void this.audio.play().catch(() => {});
  };

  private ensureAudio(): void {
    if (this.disposed) return;

    if (!this.audio) {
      const audio = new Audio(CHRISTMAS_TRACK_URL);
      audio.loop = true;
      audio.volume = 1.0;
      audio.preload = 'auto';
      (audio as unknown as { playsInline?: boolean }).playsInline = true;
      audio.addEventListener('ended', this.onTrackEnded);
      this.audio = audio;
    }

    if (!this.ctx) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaElementSource(this.audio);

        // Boost volume strongly while limiting peaks to prevent digital clipping
        const boostGain = ctx.createGain();
        boostGain.gain.value = 1.85;

        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-5, ctx.currentTime);
        limiter.knee.setValueAtTime(6, ctx.currentTime);
        limiter.ratio.setValueAtTime(8, ctx.currentTime);
        limiter.attack.setValueAtTime(0.003, ctx.currentTime);
        limiter.release.setValueAtTime(0.15, ctx.currentTime);

        source.connect(boostGain);
        boostGain.connect(limiter);
        limiter.connect(ctx.destination);

        this.ctx = ctx;
        this.sourceNode = source;
        this.boostGain = boostGain;
        this.limiter = limiter;
      } catch {
        // Fallback: native HTMLAudioElement playback at max volume (1.0)
      }
    }
  }

  public async play(): Promise<boolean> {
    if (this.disposed) return false;
    this.ensureAudio();

    try {
      const resumePromise =
        this.ctx && this.ctx.state === 'suspended'
          ? this.ctx.resume()
          : Promise.resolve();

      let playPromise: Promise<void> = Promise.resolve();
      if (this.audio) {
        this.audio.loop = true;
        this.audio.volume = 1.0;
        playPromise = this.audio.play();
      }

      await Promise.all([resumePromise, playPromise]);
      this.playing = Boolean(this.audio);
      return this.playing;
    } catch {
      this.playing = false;
      return false;
    }
  }

  public pause(): void {
    this.playing = false;
    if (this.audio) {
      this.audio.pause();
    }
  }

  public async toggle(): Promise<boolean> {
    if (this.playing) {
      this.pause();
      return false;
    }
    return this.play();
  }

  public playSparkleChime(): void {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [79, 84, 88];
    notes.forEach((midi, idx) => {
      if (!this.ctx) return;
      const time = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.14, time + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.55);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(time);
      osc.stop(time + 0.6);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.pause();
    if (this.audio) {
      this.audio.removeEventListener('ended', this.onTrackEnded);
      this.audio.src = '';
      this.audio = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.boostGain) {
      this.boostGain.disconnect();
      this.boostGain = null;
    }
    if (this.limiter) {
      this.limiter.disconnect();
      this.limiter = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
