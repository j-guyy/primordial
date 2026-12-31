/** All sounds are made on the spot. They are guesses. */
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private hiss!: AudioBuffer; on = true;
  start(): void {
    if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = 0.8; const l = c.createDynamicsCompressor(); this.out.connect(l).connect(c.destination);
      this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.hiss; n.loop = true; f.type = 'lowpass'; f.frequency.value = 240; g.gain.value = 0.05; n.connect(f).connect(g).connect(this.out); n.start();
    } catch { this.c = null; }
  }
  stop(): void { void this.c?.suspend(); }
  tone(from: number, to: number, long: number, loud: number, type: OscillatorType = 'sine', pan = 0, wait = 0): void {
    const c = this.c; if (!c || !this.on) return; const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime + wait; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long); p.pan.value = pan; o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + long + 0.05);
  }
  noise(pitch: number, long: number, loud: number, pan = 0): void {
    const c = this.c; if (!c || !this.on) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime; n.buffer = this.hiss; f.type = 'lowpass'; f.frequency.setValueAtTime(pitch, t); f.frequency.exponentialRampToValueAtTime(pitch * 0.25, t + long);
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); p.pan.value = pan; n.connect(f).connect(g).connect(p).connect(this.out); n.start(t, Math.random() * 0.5, long + 0.05);
  }
}
