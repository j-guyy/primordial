import { clamp } from './noise.ts';

type Voice = { gain: GainNode; filter: BiquadFilterNode };
/** What the sea sounds like right now, each 0 to 1. `beat` is the size of the animal's strokes, `threat` how close it is to being caught. */
export interface Scene { digging: number; swimming: number; threat: number; size: number }

/**
 * Everything here is made by the browser as you play, and everything is a guess: no one knows what the Cambrian sea
 * sounded like. No animal here is known to have had a voice, so they are only heard moving.
 */
export class Sound {
  private ctx: AudioContext | null = null; private master!: GainNode; private wet!: GainNode; private grit!: AudioBuffer;
  private bed!: Voice; private dig!: Voice; private rush!: Voice; private mud!: Voice; private air!: Voice; private pad!: GainNode;
  private heart = 0; private next = 0; private crackle = 3; private rock = false; private low = 0;
  muted = false;

  start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const c = this.ctx = new AudioContext(), limit = c.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; limit.connect(c.destination);
      this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(limit);
      const len = c.sampleRate * 6, b = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let v = 0; for (let i = 0; i < len; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.2 * Math.min(1, i / 9000, (len - i) / 9000); } }
      this.grit = b;
      // Echo from a wide, dark space: noise that dies away and loses its high notes.
      const tail = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = tail.getChannelData(ch); let v = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length, k = 0.5 - 0.42 * t; v += (Math.random() * 2 - 1 - v) * k; d[i] = v * (1 - t) ** 3.2; } }
      const echo = c.createConvolver(); echo.buffer = tail; this.wet = c.createGain(); this.wet.gain.value = 0.55; this.wet.connect(echo).connect(this.master);
      const loop = (type: BiquadFilterType, hz: number, level: number, rate = 1): Voice => { const s = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; filter.type = type; filter.frequency.value = hz; gain.gain.value = level; s.connect(filter).connect(gain).connect(this.master); s.start(0, Math.random() * 5); return { gain, filter }; };
      this.bed = loop('lowpass', 210, 0.8); this.dig = loop('lowpass', 1100, 0); this.rush = loop('bandpass', 420, 0, 1.4); this.mud = loop('lowpass', 95, 0, 0.45); this.air = loop('bandpass', 620, 0, 1.2); this.air.filter.Q.value = 0.5;
      // A slow swell far overhead, so that the background is never quite still.
      const swell = c.createOscillator(), depth = c.createGain(); swell.frequency.value = 0.07; depth.gain.value = 55; swell.connect(depth).connect(this.bed.filter.frequency); swell.start();
      this.pad = c.createGain(); this.pad.gain.value = 0.8; this.pad.connect(this.master); this.pad.connect(this.wet); this.next = c.currentTime + 4;
      this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.5, c.currentTime + 3);
    } catch { this.ctx = null; }
  }
  toggle(): void { this.muted = !this.muted; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.1); }

  /** A tiny, dull tick as a leg comes down on mud. `side` runs from -1 (left ear) to 1 (right ear). */
  step(strength: number, pitch = 1, side = 0): void {
    const c = this.ctx; if (!c || strength <= 0) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime;
    s.buffer = this.grit; f.type = 'bandpass'; f.frequency.value = (700 + Math.random() * 1100) * pitch; f.Q.value = 2.5; p.pan.value = clamp(side, -1, 1);
    g.gain.setValueAtTime(0.5 * strength, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045 / Math.min(1, pitch));
    s.connect(f).connect(g).connect(p); p.connect(this.master); p.connect(this.wet); s.start(t, Math.random() * 5, 0.06 / Math.min(1, pitch));
  }
  private note(hz: number, at: number, level: number, rise: number, fall: number, to: AudioNode, type: OscillatorType = 'sine'): void {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + rise); g.gain.exponentialRampToValueAtTime(0.0004, at + rise + fall); o.connect(g).connect(to); o.start(at); o.stop(at + rise + fall + 0.05);
  }
  /** Told of every cue, heard or not. */ onCue: (kind: string) => void = () => {};
  /** A soft two-note swell when something is learned, a low one when something notices you, and the noises of eating, breaking and splitting rock. */
  cue(kind: 'find' | 'danger' | 'eat' | 'crack' | 'split'): void {
    this.onCue(kind); const c = this.ctx; if (!c) return; const t = c.currentTime;
    if (kind === 'eat' || kind === 'crack') { for (let i = 0; i < 5; i++) setTimeout(() => this.step(kind === 'eat' ? 1 : 2.4, kind === 'eat' ? 1.5 : 0.8), i * (kind === 'eat' ? 90 : 60)); return; }
    if (kind === 'split') { for (const [i, k] of [2.4, 1.6, 3, 0.9, 1.3, 0.6].entries()) setTimeout(() => this.step(k * 2, 2.6 - i * 0.2), i * 38 + Math.random() * 20); this.note(58, t, 0.35, 0.01, 0.5, this.master); return; }
    (kind === 'find' ? [392, 587] : [73, 69]).forEach((hz, i) => this.note(hz, t + i * (kind === 'find' ? 0.13 : 0.45), kind === 'find' ? 0.11 : 0.5, 0.06, 1.45, i ? this.pad : this.master));
  }

  private hum: { g: GainNode; o: OscillatorNode[] } | null = null;
  /** The hum of a net full of food, or of quiet chewing. `rise` lifts it by up to an octave. */
  flow(level: number, rise = 0): void {
    const c = this.ctx; if (!c || (!this.hum && level < 0.01)) return; if (!this.hum) { const g = c.createGain(); g.gain.value = 0; g.connect(this.master); this.hum = { g, o: [1, 1.5, 2.005].map((k) => { const o = c.createOscillator(); o.frequency.value = 196 * k; o.connect(g); o.start(); return o; }) }; }
    const t = c.currentTime; this.hum.g.gain.setTargetAtTime(level * 0.07, t, 0.12); this.hum.o.forEach((o, i) => o.frequency.setTargetAtTime(196 * [1, 1.5, 2.005][i] * 2 ** (rise * 0.8), t, 0.25));
  }
  /** A frog-like call: a few short pulses of a low tone. `far` makes it faint. */
  croak(level: number, hz = 120, side = 0): void {
    const c = this.ctx; if (!c) return; for (let i = 0; i < 4; i++) { const t = c.currentTime + i * 0.13, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.85, t); o.frequency.linearRampToValueAtTime(hz * 1.12, t + 0.08); f.type = 'bandpass'; f.frequency.value = hz * 4; f.Q.value = 1.6; g.gain.setValueAtTime(0.0005, t); g.gain.linearRampToValueAtTime(level * 0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.11); p.pan.value = clamp(side, -1, 1); o.connect(f).connect(g).connect(p); p.connect(this.master); p.connect(this.wet); o.start(t); o.stop(t + 0.13); }
  }
  /** A thud that comes through the mud. `side` runs from -1 (left) to 1 (right). */
  thud(level: number, side: number, hz = 62): void {
    const c = this.ctx; if (!c || level < 0.02) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.setValueAtTime(hz * 1.7, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.09); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3); p.pan.value = clamp(side, -1, 1); o.connect(g).connect(p).connect(this.master); o.start(t); o.stop(t + 0.32);
  }

  /** The mudflow, 0 to 1: more felt than heard at first, then everything. */
  rumble(level: number): void { if (!this.ctx || level === this.low) return; this.low = level; const t = this.ctx.currentTime; this.mud.gain.gain.setTargetAtTime(level * 3.6, t, 0.25); this.mud.filter.frequency.setTargetAtTime(70 + level * level * 420, t, 0.25); }
  /** Wind on the mountain, for the rock scene, where the sea is silent. */
  wind(level: number): void { this.rock = level > 0; if (!this.ctx) return; const t = this.ctx.currentTime; this.air.gain.gain.setTargetAtTime(level * 0.5, t, 0.8); this.bed.gain.gain.setTargetAtTime(level > 0 ? 0 : 0.8, t, 0.8); }

  private open: { wind: number; dry: number } | null = null; private gust = 0; private wing = 6;
  /** An open plain in place of the sea: `wind` is how hard it blows and `dry` how much the mud cracks, each 0 to 1. Without a word, the sea again. */
  plain(wind?: number, dry = 0): void { const was = this.open; this.open = wind === undefined ? null : { wind, dry }; if (!this.ctx || (!was && !this.open)) return; const t = this.ctx.currentTime; if (!this.open) { this.air.gain.gain.setTargetAtTime(0, t, 0.8); this.bed.gain.gain.setTargetAtTime(0.8, t, 0.8); } else if (!was) this.bed.gain.gain.setTargetAtTime(0.16, t, 0.8); }
  /** Wings of an insect going by. None is heard to sing: no insect is known to have done so this early. */
  private whirr(level: number): void {
    const c = this.ctx!, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), beat = c.createOscillator(), deep = c.createGain(), v = c.createGain(), p = c.createStereoPanner(), from = Math.random() < 0.5 ? -1 : 1, long = 0.7 + Math.random() * 0.9; n.buffer = this.grit; n.loop = true; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 900; f.Q.value = 1.4; beat.frequency.setValueAtTime(34 + Math.random() * 12, t); beat.type = 'triangle'; deep.gain.value = 0.5; v.gain.value = 0.5; beat.connect(deep).connect(v.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level, t + long * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + long); p.pan.setValueAtTime(from * 0.9, t); p.pan.linearRampToValueAtTime(-from * 0.9, t + long); n.connect(f).connect(v).connect(g).connect(p).connect(this.master); n.start(t, Math.random() * 5); beat.start(t); n.stop(t + long + 0.05); beat.stop(t + long + 0.05);
  }

  /** Slow, open chords with long rests: a hint of music that never tells you what to feel. */
  private play(size: number): void {
    const c = this.ctx!, t = c.currentTime, root = this.rock ? 110 : 82.4 * (size > 1.6 ? 0.75 : 1), steps = this.rock ? [1, 1.5, 2, 2.5, 3] : [1, 1.5, 1.782, 2.25, 2.67];
    const chosen = steps.filter(() => Math.random() < 0.55).slice(0, 3); for (const [i, k] of (chosen.length ? chosen : [1]).entries()) { this.note(root * k * 2, t + i * 0.7, 0.045, 2.6, 6, this.pad); this.note(root * k * 2 * 1.003, t + i * 0.7, 0.03, 3, 6, this.pad, 'triangle'); }
    this.next = t + 9 + Math.random() * 10;
  }

  update(dt: number, s: Scene): void {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    if (t > this.next) this.play(s.size); if (this.rock) return;
    this.dig.gain.gain.setTargetAtTime(s.digging * 0.8, t, 0.08); this.bed.filter.frequency.setTargetAtTime(210 + s.swimming * 200, t, 0.3);
    this.rush.gain.gain.setTargetAtTime(s.swimming * 0.55, t, 0.15); this.rush.filter.frequency.setTargetAtTime((300 + s.swimming * 500) / Math.sqrt(Math.max(0.5, s.size)), t, 0.2);
    if (this.open) { // gusts that come and go, mud that cracks as it dries, and wings
      const { wind, dry } = this.open; this.gust += dt; const k = 0.5 + 0.3 * Math.sin(this.gust * 0.31) + 0.2 * Math.sin(this.gust * 0.83 + 1); this.air.gain.gain.setTargetAtTime(wind * k * 0.5, t, 0.5); this.air.filter.frequency.setTargetAtTime(380 + 420 * k, t, 0.6);
      if ((this.wing -= dt) < 0) { this.wing = 7 + Math.random() * 16; this.whirr(0.5); } if ((this.crackle -= dt) < 0) { this.crackle = 1.5 + Math.random() * (3 + 9 * (1 - dry)); const side = Math.random() * 2 - 1, n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) setTimeout(() => this.step(dry * (0.15 + Math.random() * 0.3), 1.9 + Math.random() * 0.8, side), i * (30 + Math.random() * 90)); }
    }
    // Small lives going on out of sight.
    if ((this.crackle -= dt) < 0) { this.crackle = 0.6 + Math.random() * 4; const side = Math.random() * 2 - 1, k = 0.05 + Math.random() * 0.12, n = 1 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) setTimeout(() => this.step(k, 1.4 + Math.random(), side), i * (45 + Math.random() * 40)); }
    // A pulse that quickens as a hunter closes in.
    if (s.threat > 0.5 && (this.heart -= dt) < 0) { this.heart = 1.15 - s.threat * 0.6; this.note(46, t, 0.5 * s.threat, 0.02, 0.22, this.master); this.note(41, t + 0.17, 0.34 * s.threat, 0.02, 0.25, this.master); }
  }
}
