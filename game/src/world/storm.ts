import { damp, smooth } from '../core/noise.ts';

export type Phase = 'calm' | 'warning' | 'surge' | 'clearing';
const LONG: Record<Exclude<Phase, 'calm'>, number> = { warning: 11, surge: 13, clearing: 10 };

/** A storm on the surface, felt on the sea floor: the light goes, a surge runs along the mud, and then the water clears. No graphics here. */
export class Storm {
  phase: Phase = 'calm'; /** Seconds into the phase, and until the next storm while it is calm. */ clock = 0; wait: number; angle = 0; passed = 0;
  /** 0 to 1: how far the light has gone, how muddy the water is, how hard it drags, how far the sea lilies lean, and how loud it is. */
  dark = 0; murk = 0; push = 0; lean = 0; roar = 0; onPhase: (p: Phase) => void = () => {}; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; this.wait = 110; this.angle = rand() * 6.28; }
  get x(): number { return Math.sin(this.angle); }
  get z(): number { return Math.cos(this.angle); }
  private to(p: Phase): void { this.phase = p; this.clock = 0; if (p === 'calm') { this.wait = 150 + this.rand() * 70; this.angle = this.rand() * 6.28; this.passed++; } this.onPhase(p); }
  start(): void { if (this.phase === 'calm') this.to('warning'); }
  /** Back to clear water at once, for a new start. */
  end(): void { this.phase = 'calm'; this.clock = 0; this.wait = Math.max(this.wait, 45); this.dark = this.murk = this.push = this.lean = this.roar = 0; }

  update(dt: number, running: boolean): void {
    if (running) this.clock += dt;
    if (this.phase === 'calm') { if (running && (this.wait -= dt) <= 0) this.to('warning'); } else if (this.clock > LONG[this.phase]) this.to(this.phase === 'warning' ? 'surge' : this.phase === 'surge' ? 'clearing' : 'calm');
    const t = this.clock, w = this.phase === 'warning' ? smooth(0, LONG.warning, t) : 0, s = this.phase === 'surge' ? 1 : 0, beat = 0.78 + 0.22 * Math.sin(t * 1.7), ease = (a: number, b: number, k: number) => damp(a, b, k, dt);
    this.dark = ease(this.dark, w * 0.4 + s * 0.46, 1.1); this.murk = ease(this.murk, w * 0.1 + s * 0.42, 0.75); this.push = ease(this.push, s * beat, 1.6); this.lean = ease(this.lean, w * 0.4 + s * (0.85 + 0.15 * beat), 1.5); this.roar = ease(this.roar, w * 0.35 + s * 0.8 * beat, 1.5);
  }
}
