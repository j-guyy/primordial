/** Everything here is a guess: no one knows what the Cambrian sea sounded like. */
export class Sound {
  private ctx: AudioContext | null = null; private master!: GainNode; private bed!: BiquadFilterNode; private dig!: GainNode; private grit!: AudioBuffer;
  muted = false;

  start(): void {
    try {
      const c = this.ctx = new AudioContext(); this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
      const len = c.sampleRate * 6, b = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let v = 0; for (let i = 0; i < len; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.2 * Math.min(1, i / 9000, (len - i) / 9000); } }
      this.grit = b;
      const loop = (filter: number, gain: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = filter; g.gain.value = gain; s.connect(f).connect(g).connect(this.master); s.start(0, Math.random() * 5); return { f, g }; };
      this.bed = loop(210, 0.9).f; this.dig = loop(1100, 0).g;
      this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.5, c.currentTime + 3);
    } catch { this.ctx = null; }
  }
  toggle(): void { this.muted = !this.muted; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.1); }
  /** A tiny, dull tick as a leg comes down on mud. */
  step(strength: number, pitch = 1): void {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.grit; f.type = 'bandpass'; f.frequency.value = (700 + Math.random() * 1100) * pitch; f.Q.value = 2.5;
    g.gain.setValueAtTime(0.5 * strength, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 5, 0.06);
  }
  /** A soft two-note swell when something is learned, or a low one when something notices you. */
  cue(kind: 'find' | 'danger' | 'eat' | 'crack'): void {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    if (kind === 'eat' || kind === 'crack') { for (let i = 0; i < 5; i++) setTimeout(() => this.step(kind === 'eat' ? 1 : 2.4, kind === 'eat' ? 1.5 : 0.8), i * (kind === 'eat' ? 90 : 60)); return; }
    (kind === 'find' ? [392, 587] : [73, 69]).forEach((hz, i) => {
      const o = c.createOscillator(), g = c.createGain(), at = t + i * (kind === 'find' ? 0.13 : 0.45); o.type = 'sine'; o.frequency.value = hz;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(kind === 'find' ? 0.11 : 0.5, at + 0.06); g.gain.exponentialRampToValueAtTime(0.0005, at + 1.5);
      o.connect(g).connect(this.master); o.start(at); o.stop(at + 1.6);
    });
  }
  update(digging: number, swimming: number): void {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.dig.gain.setTargetAtTime(digging * 0.8, t, 0.08); this.bed.frequency.setTargetAtTime(210 + swimming * 260, t, 0.3);
  }
}
