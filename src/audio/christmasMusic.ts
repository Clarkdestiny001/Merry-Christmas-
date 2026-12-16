// Procedural Web Audio holiday music synthesizer inspired by festive celesta & warm strings
// Zero external audio files — 100% deterministic in-browser synthesis.

interface NoteEvent {
  midi: number;
  durationBeats: number;
  harmony?: number[];
}

// Gentle, nostalgic 3/4 Christmas waltz melody ("Somewhere in My Memory" spirit)
const MELODY_SEQUENCE: NoteEvent[] = [
  // Phrase 1
  { midi: 64, durationBeats: 2, harmony: [48, 55, 60] }, // E4 over Cmaj
  { midi: 67, durationBeats: 1 }, // G4
  { midi: 72, durationBeats: 3, harmony: [48, 55, 64] }, // C5
  { midi: 71, durationBeats: 2, harmony: [43, 55, 59] }, // B4 over G
  { midi: 69, durationBeats: 1 }, // A4
  { midi: 67, durationBeats: 3, harmony: [45, 52, 60] }, // G4 over Am

  // Phrase 2
  { midi: 65, durationBeats: 2, harmony: [41, 53, 57] }, // F4 over F
  { midi: 69, durationBeats: 1 }, // A4
  { midi: 67, durationBeats: 2, harmony: [48, 55, 60] }, // G4 over C
  { midi: 64, durationBeats: 1 }, // E4
  { midi: 62, durationBeats: 3, harmony: [43, 50, 59] }, // D4 over G
  { midi: 62, durationBeats: 3 },

  // Phrase 3
  { midi: 64, durationBeats: 2, harmony: [48, 55, 60] }, // E4
  { midi: 67, durationBeats: 1 }, // G4
  { midi: 74, durationBeats: 3, harmony: [43, 55, 59] }, // D5 over G
  { midi: 72, durationBeats: 2, harmony: [45, 52, 60] }, // C5 over Am
  { midi: 71, durationBeats: 1 }, // B4
  { midi: 69, durationBeats: 3, harmony: [41, 53, 57] }, // A4 over F

  // Phrase 4 resolution
  { midi: 67, durationBeats: 2, harmony: [48, 55, 60] }, // G4 over C
  { midi: 64, durationBeats: 1 }, // E4
  { midi: 62, durationBeats: 2, harmony: [43, 50, 59] }, // D4 over G
  { midi: 64, durationBeats: 1 }, // E4
  { midi: 60, durationBeats: 3, harmony: [48, 55, 60] }, // C4 over C
  { midi: 60, durationBeats: 3 },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ChristmasMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private timerId: number | null = null;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private playing = false;
  private readonly beatSeconds = 0.56; // ~107 BPM gentle 3/4 waltz

  public isPlaying(): boolean {
    return this.playing;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.34;

      // Soft warm hall impulse response
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createWarmHallImpulse(this.ctx, 2.4, 2.8);

      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.42;

      const dryGain = this.ctx.createGain();
      dryGain.gain.value = 0.72;

      this.masterGain.connect(dryGain);
      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);

      dryGain.connect(this.ctx.destination);
      wetGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private createWarmHallImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        // Low-pass filter the reverb tail for velvety warmth
        lp = lp * 0.78 + white * 0.22;
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  public async play(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.playing) return;

    this.playing = true;
    this.nextNoteTime = ctx.currentTime + 0.08;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.36, ctx.currentTime, 0.12);
    }

    this.scheduleLoop();
  }

  public pause(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
  }

  public async toggle(): Promise<boolean> {
    if (this.playing) {
      this.pause();
      return false;
    }
    await this.play();
    return true;
  }

  private scheduleLoop = (): void => {
    if (!this.playing || !this.ctx) return;

    const lookAhead = 0.25;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      const ev = MELODY_SEQUENCE[this.stepIndex];
      const dur = ev.durationBeats * this.beatSeconds;
      this.triggerCelestaNote(ev.midi, this.nextNoteTime, dur);

      if (ev.harmony) {
        for (const hMidi of ev.harmony) {
          this.triggerWarmPadNote(hMidi, this.nextNoteTime, dur * 1.45);
        }
      }

      this.nextNoteTime += dur;
      this.stepIndex = (this.stepIndex + 1) % MELODY_SEQUENCE.length;
    }

    this.timerId = window.setTimeout(this.scheduleLoop, 80);
  };

  private triggerCelestaNote(midi: number, time: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    const freq = midiToFreq(midi);

    // Pure bell fundamental + soft octave shimmer overtone
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.16, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(duration, 0.75));

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.28, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration + 0.45);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.55);
    osc2.stop(time + duration + 0.55);
  }

  private triggerWarmPadNote(midi: number, time: number, duration: number): void {
    if (!this.ctx || !this.masterGain) return;
    const freq = midiToFreq(midi);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.075, time + 0.35);
    gain.gain.setValueAtTime(0.075, time + Math.max(0.4, duration - 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration + 0.35);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + duration + 0.45);
  }

  public playSparkleChime(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [79, 84, 88];
    notes.forEach((m, idx) => {
      this.triggerCelestaNote(m, now + idx * 0.06, 0.45);
    });
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
