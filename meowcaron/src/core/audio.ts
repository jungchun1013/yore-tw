import { ShopMusic, type MusicCue, type MusicTracks } from './music';
import { clips, loadVoices, rotation, voiceFor, type Cue, type Voice } from './voices';
import napPurr from '../assets/cats/15-nap-purr.wav';
import nibble from '../assets/cats/16-nibble.wav';

// The scene advances one bite at a time. Studio can schedule the same sequence up front.
export const BITE_OPEN_MS = [0, 215, 465] as const;
export const BITE_CLOSE_MS = 100;
const NIBBLE_SECONDS = 0.5; // Each slice includes the softer crunch after contact.
const NIBBLE_GAIN = 0.58 * 10 ** (-6 / 20);
const ABILITY_MEOW_GAIN = 10 ** (-9 / 20);
const PURR_GAIN = 0.8 * 10 ** (-9 / 20); // same 80% fader as calls, -9 dB instead of ~-3 dB
type Playback = { tappedAt?: number; ended?: () => void };

// Preserve the gain of ordinary sounds. Leave room for simultaneous effects from the shop.
function protectOutput(ctx: AudioContext, master: GainNode): void {
  const guard = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 2048 - 1, a = Math.abs(x);
    curve[i] = a <= 0.38 ? x : Math.sign(x) * (0.38 + 0.24 * Math.tanh((a - 0.38) / 0.24));
  }
  guard.curve = curve;
  guard.oversample = '2x';
  master.connect(guard).connect(ctx.destination);
}

/** Samples and synthesised cues share one master gain. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private nextClip = new Map<string, number>();
  private napping = false;
  private purr?: { source: AudioBufferSourceNode; level: GainNode };
  private playing: GainNode | null = null;
  private request = 0;
  private lastCatVoice = -Infinity;
  private soundEnabled = true;
  private adMuted = false;
  private tracks?: MusicTracks;
  private music?: ShopMusic;
  private musicOn = true;
  set musicEnabled(on: boolean) { this.musicOn = on; this.syncAmbience(); }
  get enabled(): boolean { return this.soundEnabled; }
  set enabled(value: boolean) { this.soundEnabled = value; this.syncVolume(); }
  get muted(): boolean { return this.adMuted; }
  set muted(playing: boolean) { this.adMuted = playing; this.syncVolume(); }

  /** Called from the first gesture in the shop only. Studio stays silent between auditions. */
  startMusic(tracks: MusicTracks): void {
    this.tracks = tracks;
    this.syncAmbience();
    document.addEventListener('visibilitychange', () => this.syncAmbience());
  }

  setNapping(asleep: boolean): void {
    if (asleep === this.napping) return;
    this.napping = asleep;
    this.syncAmbience();
  }

  private syncAmbience(): void {
    if (!this.tracks) return;
    const audible = this.enabled && !this.muted && !document.hidden;
    if (audible && (this.musicOn || this.napping)) {
      const ctx = this.ensure();
      if (!ctx || !this.master) return;
      if (this.musicOn) this.music ??= new ShopMusic(ctx, this.master, this.tracks, url => this.loadClip(ctx, url));
      if (this.napping && !this.purr) void this.startPurr(ctx, this.master);
    }
    this.music?.setActive(audible && this.musicOn);
    if (this.purr && (!audible || !this.napping)) {
      const { source, level } = this.purr;
      const t = source.context.currentTime;
      level.gain.setTargetAtTime(0, t, 0.019);
      source.stop(t + 0.14);
      this.purr = undefined;
    }
  }

  /** One quiet loop for the entire shop, even with several occupied beds. */
  private async startPurr(ctx: AudioContext, master: GainNode): Promise<void> {
    const buffer = await this.loadClip(ctx, napPurr);
    if (!buffer || this.purr || !this.enabled || this.muted || document.hidden || !this.napping) return;
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    level.gain.value = 0;
    level.gain.setTargetAtTime(PURR_GAIN, ctx.currentTime, 0.075);
    source.connect(level).connect(master);
    source.onended = () => level.disconnect();
    source.start();
    this.purr = { source, level };
  }

  private syncVolume(): void {
    this.syncAmbience();
    if (!this.master || !this.ctx) return;
    const on = this.enabled && !this.muted;
    if (!on) this.stopVoice();
    this.master.gain.setTargetAtTime(on ? 0.25 : 0, this.ctx.currentTime, 0.002);
  }

  private ensure(): AudioContext | null {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled && !this.muted ? 0.25 : 0;
      protectOutput(this.ctx, this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private loadClip(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    let clip = this.buffers.get(url);
    if (!clip) {
      clip = fetch(url).then(response => {
        if (!response.ok) throw new Error(response.statusText);
        return response.arrayBuffer();
      }).then(bytes => ctx.decodeAudioData(bytes)).catch(() => {
        this.buffers.delete(url); // Retry on the next reaction.
        return null;
      });
      this.buffers.set(url, clip);
    }
    return clip;
  }

  prepareSnack(gen: string): void {
    if (this.enabled && !this.muted && this.ctx && voiceFor(gen, 'snack', loadVoices()).sound === 'nibble') {
      void this.loadClip(this.ctx, nibble);
    }
  }

  catVoice(cue: Cue, gen: string, { bite = 0, ability = false } = {}): void {
    const now = performance.now();
    if (!this.enabled || this.muted || (cue !== 'snack' && now - this.lastCatVoice < 385)) return;
    const voice = voiceFor(gen, cue, loadVoices());
    if (voice.sound === 'mute' || !voice.volume) return;
    if (cue === 'snack') {
      if (voice.sound === 'yum' || voice.sound === 'nibble') {
        const ctx = this.ensure();
        if (!ctx || !this.master) return;
        const master = this.master;
        if (voice.sound === 'yum') this.playYum(ctx, voice, master, ctx.currentTime);
        else void this.loadClip(ctx, nibble).then(buffer => {
          if (!buffer || !this.enabled || this.muted || performance.now() - now > BITE_CLOSE_MS) return;
          this.playNibble(ctx, buffer, voice, master, ctx.currentTime, bite);
        });
        return;
      }
      if (bite) return; // Custom calls play once per macaron.
    } else this.lastCatVoice = now;
    // Leave room for the opening notes without changing the cat's saved voice.
    const mix = ability && this.musicOn ? { ...voice, volume: voice.volume * ABILITY_MEOW_GAIN } : voice;
    void this.playVoice(mix, gen + '.' + cue, { tappedAt: now });
  }

  stopVoice(): void {
    ++this.request;
    // Fade an independent gate so stopping mid-attack never cancels a running envelope.
    if (this.playing && this.ctx) {
      this.playing.gain.setTargetAtTime(0, this.ctx.currentTime, 0.003);
      this.playing = null;
    }
  }

  /** Preview skips tap throttling. The game and editor use the same pitch, onset and output gain. */
  async playVoice(voice: Voice, key: string, { tappedAt, ended }: Playback = {}): Promise<boolean> {
    this.stopVoice();
    if (!this.enabled || this.muted || voice.sound === 'mute' || !voice.volume) return false;
    const ctx = this.ensure(), master = this.master;
    if (!ctx || !master) return false;
    const ticket = this.request, index = this.nextClip.get(key) ?? 0;
    const id = voice.sound === 'rotate' ? rotation[index] : voice.sound;
    const buffer = id === 'yum' ? null : await this.loadClip(ctx, id === 'nibble' ? nibble : clips[id]);
    if ((!buffer && id !== 'yum') || ticket !== this.request || !this.enabled || this.muted
      || (tappedAt !== undefined && performance.now() - tappedAt > 350)) return false;
    if (voice.sound === 'rotate') this.nextClip.set(key, (index + 1) % rotation.length);

    const gate = ctx.createGain(), now = ctx.currentTime;
    this.playing = gate;
    gate.connect(master);
    let last: AudioScheduledSourceNode;
    if (buffer && id !== 'nibble') {
      const sample = ctx.createBufferSource(), level = ctx.createGain();
      sample.buffer = buffer;
      // The dip and upward inflection of "nia?" are in the recording, like the kitten calls.
      const rate = 2 ** (voice.pitch / 12), end = now + buffer.duration / rate;
      sample.playbackRate.value = rate;
      const amplitude = 0.72 * voice.volume / 100;
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(amplitude, now + 0.016);
      level.gain.setValueAtTime(amplitude, end - 0.028);
      level.gain.linearRampToValueAtTime(0, end);
      sample.connect(level).connect(gate);
      last = sample;
      sample.start(now);
    } else {
      // Studio previews the full snack. Gameplay schedules each bite as the cat eats.
      const bites = BITE_OPEN_MS.map((ms, i) => buffer
        ? this.playNibble(ctx, buffer, voice, gate, now + ms / 1000, i)
        : this.playYum(ctx, voice, gate, now + ms / 1000));
      last = bites[bites.length - 1];
    }
    last.onended = () => {
      gate.disconnect();
      if (this.playing === gate) this.playing = null;
      if (ticket === this.request) ended?.();
    };
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', when = 0, gain = 1): void {
    if (!this.enabled || this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  /** Synthesised meow: a sawtooth glide up then down through a sweeping low-pass. pitch 1 = adult cat, 1.4 = kitten. */
  meow(pitch = 1, dur = 0.45): void {
    if (!this.enabled || this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const f0 = 380 * pitch, fPeak = 720 * pitch, fEnd = 340 * pitch;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    const osc2 = ctx.createOscillator(); osc2.type = 'sine';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 2.5;
    const g = ctx.createGain();
    for (const [o, mul] of [[osc, 1], [osc2, 2]] as const) {
      o.frequency.setValueAtTime(f0 * mul, t0);
      o.frequency.linearRampToValueAtTime(fPeak * mul, t0 + dur * 0.3);
      o.frequency.setValueAtTime(fPeak * mul, t0 + dur * 0.55);
      o.frequency.exponentialRampToValueAtTime(fEnd * mul, t0 + dur);
    }
    filt.frequency.setValueAtTime(900 * pitch, t0);
    filt.frequency.linearRampToValueAtTime(2200 * pitch, t0 + dur * 0.35);
    filt.frequency.exponentialRampToValueAtTime(700 * pitch, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.04);
    g.gain.setValueAtTime(0.5, t0 + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    osc.connect(filt); osc2.connect(g2).connect(filt); filt.connect(g).connect(this.master);
    osc.start(t0); osc2.start(t0); osc.stop(t0 + dur + 0.05); osc2.stop(t0 + dur + 0.05);
  }

  /** A soft hiss: band-passed noise burst. */
  hiss(): void {
    if (!this.enabled || this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const dur = 0.35;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.8;
    const g = ctx.createGain();
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  private playNibble(ctx: AudioContext, buffer: AudioBuffer, voice: Voice, output: GainNode, t: number, bite: number): AudioBufferSourceNode {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    const start = t + 0.04, rate = 2 ** (voice.pitch / 12);
    // Let the tail cross the next jaw opening. Keep the fade on the audio clock
    // so low voices don't drag on and high voices never reach the next slice.
    const end = start + Math.min(0.34, NIBBLE_SECONDS / rate);
    source.buffer = buffer;
    source.playbackRate.value = rate;
    level.gain.value = NIBBLE_GAIN * voice.volume / 100;
    source.connect(level).connect(output);
    level.gain.setValueAtTime(level.gain.value, start + 0.175);
    level.gain.linearRampToValueAtTime(0, end);
    source.start(start, bite * NIBBLE_SECONDS, NIBBLE_SECONDS);
    source.stop(end);
    return source;
  }

  private playYum(ctx: AudioContext, voiceMix: Voice, output: GainNode, t: number): OscillatorNode {
    const end = t + 0.185, register = 2 ** (voiceMix.pitch / 12);
    const gate = ctx.createGain();
    gate.gain.value = 1.65 * voiceMix.volume / 100;
    gate.connect(output);
    const pitch = 710 * register;
    const voice = ctx.createOscillator(), hum = ctx.createOscillator();
    // Shift the vowel formants with the voice, keeping the original bite timing.
    voice.setPeriodicWave(ctx.createPeriodicWave(
      new Float32Array(7), new Float32Array([0, 1, 0.42, 0.22, 0.12, 0.06, 0.025]),
    ));
    for (const source of [voice, hum]) {
      source.frequency.setValueAtTime(pitch * 0.88, t);
      source.frequency.linearRampToValueAtTime(pitch * 1.21, t + 0.055);
      source.frequency.exponentialRampToValueAtTime(pitch * 0.87, end);
    }
    for (const [start, vowel, gain] of [[750, 1690, 0.205], [4400, 2800, 0.14], [5050, 4630, 0.05]]) {
      const filter = ctx.createBiquadFilter(), level = ctx.createGain();
      filter.type = 'bandpass';
      filter.Q.value = 4;
      filter.frequency.setValueAtTime(start * register, t);
      filter.frequency.linearRampToValueAtTime(vowel * register, t + 0.055);
      level.gain.setValueAtTime(0, t);
      level.gain.linearRampToValueAtTime(gain, t + 0.024);
      level.gain.setValueAtTime(gain, t + 0.083);
      level.gain.linearRampToValueAtTime(0, t + 0.127);
      voice.connect(filter).connect(level).connect(gate);
    }
    const lips = ctx.createGain();
    lips.gain.setValueAtTime(0, t);
    lips.gain.linearRampToValueAtTime(0.061, t + 0.106);
    lips.gain.linearRampToValueAtTime(0, end);
    hum.connect(lips).connect(gate);
    voice.start(t); voice.stop(t + 0.13);
    hum.start(t); hum.stop(end);
    return hum;
  }

  /** Soft "boing" (ㄉㄨㄞ): a sine that drops quickly in pitch with a little wobble, like poking jelly. */
  boing(pitch = 1): void {
    if (!this.enabled || this.muted) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime, dur = 0.22;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(620 * pitch, t0);
    o.frequency.exponentialRampToValueAtTime(190 * pitch, t0 + 0.13);
    o.frequency.linearRampToValueAtTime(240 * pitch, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.7, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  nyan(): void { this.music?.rainbow(); }
  ability(cue: MusicCue): void { void this.music?.play(cue); }

  /** Sleepy little "mrrp". */
  mrrp(): void { this.tone(230, 0.12, 'triangle', 0, 0.5); this.tone(300, 0.14, 'triangle', 0.1, 0.5); this.tone(210, 0.18, 'triangle', 0.22, 0.4); }

  click(combo = 0): void { this.tone(520 + Math.min(combo, 12) * 30, 0.07, 'triangle', 0, 0.6); }
  buy(): void { this.tone(660, 0.08, 'sine'); this.tone(880, 0.12, 'sine', 0.07); }
  upgrade(): void { this.tone(523, 0.08); this.tone(659, 0.08, 'sine', 0.08); this.tone(784, 0.16, 'sine', 0.16); }
  achievement(): void { this.tone(784, 0.1, 'triangle'); this.tone(1047, 0.2, 'triangle', 0.1); }
  prestige(): void { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.25, 'sine', i * 0.09)); }
  error(): void { this.tone(180, 0.1, 'square', 0, 0.3); }
}

export const sfx = new Sfx();
