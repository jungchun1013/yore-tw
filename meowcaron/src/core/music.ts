const cues = ['post', 'bless', 'warp', 'stardust'] as const;
export type MusicCue = typeof cues[number];
export type MusicTracks = Record<'cafe' | MusicCue, string>;

const CAFE_LEVEL = 0.35; // About 9 dB below a normal cat call.

/** One looping guitar bed and one foreground cue. Keep both on the game's master gain. */
export class ShopMusic {
  private active = false;
  private guitar?: AudioBufferSourceNode;
  private loopGain: GainNode;
  private offset = 0;
  private startedAt = 0;
  private feature?: GainNode;
  private request = 0;

  constructor(
    private ctx: AudioContext, private master: GainNode, private tracks: MusicTracks,
    private load: (url: string) => Promise<AudioBuffer | null>,
  ) {
    this.loopGain = ctx.createGain();
    this.loopGain.gain.value = 0;
    this.loopGain.connect(master);
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (active) {
      void this.startGuitar();
      for (const cue of cues) void this.load(this.tracks[cue]);
      return;
    }
    ++this.request;
    this.fadeFeature();
    const t = this.ctx.currentTime;
    this.loopGain.gain.setTargetAtTime(0, t, 0.009);
    if (this.guitar) {
      this.offset = (this.offset + t - this.startedAt) % this.guitar.buffer!.duration;
      this.guitar.stop(t + 0.055);
      this.guitar = undefined;
    }
  }

  private async startGuitar(): Promise<void> {
    const clip = await this.load(this.tracks.cafe);
    if (!clip || !this.active || this.guitar) return;
    const guitar = this.ctx.createBufferSource();
    guitar.buffer = clip;
    guitar.loop = true;
    guitar.connect(this.loopGain);
    const t = this.ctx.currentTime;
    guitar.start(t, this.offset);
    this.startedAt = t;
    this.guitar = guitar;
    if (!this.feature) this.loopGain.gain.setTargetAtTime(CAFE_LEVEL, t, 0.13);
  }

  private fadeFeature(): void {
    this.feature?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.009);
    this.feature = undefined;
  }

  private foreground(volume: number): GainNode {
    this.fadeFeature();
    this.loopGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
    const gate = this.ctx.createGain();
    gate.gain.value = volume;
    gate.connect(this.master);
    this.feature = gate;
    return gate;
  }

  private finish(gate: GainNode): void {
    gate.disconnect();
    if (this.feature !== gate) return;
    this.feature = undefined;
    this.loopGain.gain.setTargetAtTime(CAFE_LEVEL, this.ctx.currentTime, 0.16);
  }

  async play(cue: MusicCue): Promise<void> {
    if (!this.active) return;
    const ticket = ++this.request;
    const clip = await this.load(this.tracks[cue]);
    if (!clip || ticket !== this.request) return;
    const gate = this.foreground(0.75);
    const source = this.ctx.createBufferSource();
    source.buffer = clip;
    source.connect(gate);
    source.onended = () => this.finish(gate);
    source.start(this.ctx.currentTime + 0.055);
  }

  /** The shop's existing eight-bit rainbow cue shares the same foreground slot. */
  rainbow(): void {
    if (!this.active) return;
    ++this.request;
    const ctx = this.ctx, gate = this.foreground(0.78);
    const bpm = 168, beat = 60 / bpm / 2; // eighth notes
    const n = (semi: number) => 440 * Math.pow(2, (semi - 9) / 12); // semitone from C4=0
    const bar = [12, 16, 19, 16, 21, 19, 16, 14, 12, 16, 19, 23, 21, 19, 16, 19]; // C5 E5 G5 E5 A5 G5 E5 D5 ...
    const bass = [0, 0, 7, 7, 5, 5, 7, 7];
    const t0 = ctx.currentTime + 0.05;
    for (let rep = 0; rep < 4; rep++) {
      bar.forEach((semi, i) => {
        const t = t0 + (rep * bar.length + i) * beat;
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = n(semi + (rep % 2 ? 2 : 0));
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.9);
        o.connect(g).connect(gate); o.start(t); o.stop(t + beat);
      });
      bass.forEach((semi, i) => {
        const t = t0 + (rep * bar.length + i * 2) * beat;
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = n(semi - 12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + beat * 1.8);
        o.connect(g).connect(gate); o.start(t); o.stop(t + beat * 2);
        if (rep === 3 && i === bass.length - 1) o.onended = () => this.finish(gate);
      });
    }
  }
}
