import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';

/**
 * The last chapter of Carimersa's life, as rules with nothing drawn: a cloud of shining radiolarians sinks through the dark, light after light, in a spiral. The
 * player glides down with it and gathers lights between its limbs, others of its kind take their share, and a long, dark shape shoots through the middle. Its one
 * fossil had about 15 radiolarians between its limbs. That they shone and came down in a cloud is our guess.
 */
export interface At { x: number; y: number; z: number }
export interface Light extends At { /** When it comes, in seconds of its wave. */ on: number; a: number; r: number; here: boolean; vx: number; vz: number; seed: number }
export interface Kin extends At { yaw: number; pitch: number; speed: number; seed: number; got: number; want: Light | null }
export type Part = 'rise' | 'fall' | 'pause' | 'shape' | 'done';
export type News = 'there' | 'wave' | 'got' | 'shape' | 'clear' | 'spilled' | 'done';
export const FULL = 24;
/** How many lights a wave has, how far each turns from the last, how wide the spiral is, how fast it sinks, and how many arms it has. */
export const WAVES = [{ count: 11, turn: 0.62, wide: 30, sink: 6.5, arms: 1 }, { count: 13, turn: -0.7, wide: 36, sink: 7.5, arms: 1 }, { count: 14, turn: 0.55, wide: 33, sink: 8, arms: 2 }, { count: 16, turn: -0.62, wide: 38, sink: 8.5, arms: 2 }];
const TOP = 82, GAP = 0.62;
export class Sinking {
  part: Part = 'rise'; time = 0; got = 0; wave = 0; readonly lights: Light[] = []; readonly kin: Kin[] = []; readonly news: News[] = []; readonly middle: At; private rand: () => number; private over: (x: number, z: number) => number; private shaped = false;
  constructor(me: At, over: (x: number, z: number) => number, kin = 3, rand: () => number = rng(5)) { this.over = over; this.rand = rand; this.middle = this.above(me); for (let i = 0; i < kin; i++) { const a = i * 2.1 + 1; this.kin.push({ x: this.middle.x + Math.sin(a) * 70, y: this.middle.y - 10 - i * 8, z: this.middle.z + Math.cos(a) * 70, yaw: a + 2, pitch: 0, speed: 0, seed: i * 7.3, got: 0, want: null }); } }
  private above(me: At): At { const a = Math.atan2(-me.x, -me.z), x = me.x + Math.sin(a) * 55, z = me.z + Math.cos(a) * 55; return { x, y: this.over(x, z) + TOP - 14, z }; }
  restart(me: At): void { if (this.part === 'done') return; Object.assign(this.middle, this.above(me)); this.lights.length = 0; this.part = 'rise'; this.time = 0; }
  private go(part: Part): void { this.part = part; this.time = 0; }
  private release(): void { const w = WAVES[this.wave % WAVES.length], a0 = this.rand() * 6.283; this.lights.length = 0; for (let i = 0; i < w.count; i++) { const arm = i % w.arms, k = Math.floor(i / w.arms), a = a0 + k * w.turn * (w.arms > 1 ? 1.5 : 1) + arm * Math.PI, r = w.wide * (0.75 + 0.25 * Math.sin(i * 1.3)); this.lights.push({ x: this.middle.x + Math.sin(a) * r, y: this.middle.y + 16, z: this.middle.z + Math.cos(a) * r, on: k * GAP * w.arms, a, r, here: true, vx: 0, vz: 0, seed: this.rand() * 100 }); } this.wave++; this.go('fall'); this.news.push('wave'); }
  get progress(): number { return clamp(this.got / FULL); }
  get task(): string { return this.part === 'rise' ? 'Rise to the falling lights' : `Lights in your basket: ${this.got} of ${FULL}`; }
  /** Whether a light has come out yet. */
  out(l: Light): boolean { return l.here && this.part !== 'rise' && this.part !== 'pause' && this.waveTime >= l.on; }
  private waveTime = 0;
  /** Where to go: the middle at first, then the light that is easiest to reach from here. */
  mark(me: At & { yaw: number }): (At & { label: string }) | null { if (this.part === 'rise' || this.part === 'pause') return { ...this.middle, label: 'Falling lights' }; if (this.part === 'done') return null; let best: Light | null = null, d = 1e9; for (const l of this.lights) if (this.out(l)) { const k = Math.hypot(l.x - me.x, (l.y - me.y) * 1.6, l.z - me.z) + 12 * Math.abs(wrapAngle(Math.atan2(l.x - me.x, l.z - me.z) - me.yaw)); if (k < d) { d = k; best = l; } } return best && { x: best.x, y: best.y, z: best.z, label: 'Light' }; }
  /** The dark shape went through the player: some of the lights are lost. */
  spill(): void { this.got = Math.max(0, this.got - 4); this.news.push('spilled'); }
  update(dt: number, me: At & { yaw: number; length: number; speed: number }, stroke: number, calm = false): void {
    this.time += dt; const M = this.middle, w = WAVES[(this.wave + WAVES.length - 1) % WAVES.length];
    if (this.part === 'rise') { if (Math.hypot(me.x - M.x, me.z - M.z) < 40 && me.y > M.y - 34) { this.news.push('there'); this.waveTime = 0; this.release(); } }
    else if (this.part === 'pause') { if (this.time > 2.6) { this.waveTime = 0; this.release(); } }
    else if (this.part === 'fall' || this.part === 'shape') {
      this.waveTime += dt; const s = Math.sin(me.yaw), c = Math.cos(me.yaw), L = me.length;
      for (const l of this.lights) {
        if (!this.out(l)) continue; const age = this.waveTime - l.on, a = l.a + age * 0.05; l.y -= w.sink * dt; l.vx = damp(l.vx, (M.x + Math.sin(a) * l.r - l.x) * 0.35, 1.5, dt); l.vz = damp(l.vz, (M.z + Math.cos(a) * l.r - l.z) * 0.35, 1.5, dt);
        const x = l.x - me.x, y = l.y - me.y, z = l.z - me.z, d = Math.hypot(x, y, z), on = x * s + z * c;
        if (stroke > 0.25 && d < L * 0.7 + 7 && on > -L * 0.4) { const ax = x - s * on, az = z - c * on, q = Math.max(0.5, Math.hypot(ax, az)), v = (me.speed * 1.3 + 12) * stroke; l.vx = damp(l.vx, (ax / q) * v + s * v * 0.7, 12, dt); l.vz = damp(l.vz, (az / q) * v + c * v * 0.7, 12, dt); }
        else if (stroke < 0.15 && d < L * 0.5 + 5) { l.here = false; this.got++; this.news.push('got'); }
        l.x += l.vx * dt; l.z += l.vz * dt; if (l.y < this.over(l.x, l.z) + 2) l.here = false;
      }
      if (this.got >= FULL) { this.go('done'); this.news.push('done'); return; }
      if (!calm && !this.shaped && this.wave >= 2 && this.part === 'fall' && this.time > 3.5) { this.shaped = true; this.go('shape'); this.news.push('shape'); }
      else if (this.part === 'shape' && this.time > 6) { this.go('fall'); this.time = 4; this.news.push('clear'); }
      if (this.lights.every((l) => !l.here)) this.go('pause');
    }
    // The others take what is left over. They keep off what the player is about to reach.
    for (const k of this.kin) {
      if (!k.want || !k.want.here || !this.out(k.want)) { k.want = null; let d = 1e9; for (const l of this.lights) if (this.out(l) && this.waveTime - l.on > 3.2 * mode.warn && Math.hypot(l.x - me.x, l.y - me.y, l.z - me.z) > 34 && !this.kin.some((o) => o !== k && o.want === l)) { const q = Math.hypot(l.x - k.x, l.y - k.y, l.z - k.z); if (q < d) { d = q; k.want = l; } } }
      const a = this.time * 0.25 + k.seed, to = k.want ?? { x: M.x + Math.sin(a) * 62, y: M.y - 14 - k.seed, z: M.z + Math.cos(a) * 62 }, x = to.x - k.x, z = to.z - k.z, d = Math.hypot(x, z), off = wrapAngle(Math.atan2(x, z) - k.yaw); k.yaw += clamp(off * 2, -1.7, 1.7) * dt; k.speed = damp(k.speed, (k.want ? 30 : 20) * Math.max(0.3, Math.cos(off)), 1.6, dt); k.x += Math.sin(k.yaw) * k.speed * dt; k.z += Math.cos(k.yaw) * k.speed * dt; const y0 = k.y; k.y = damp(k.y, Math.max(to.y, this.over(k.x, k.z) + 9), 0.9, dt); k.pitch = damp(k.pitch, clamp((k.y - y0) / Math.max(dt, 1e-4) / 40, -0.5, 0.5), 3, dt);
      const px = k.x - me.x, pz = k.z - me.z, p = Math.hypot(px, pz); if (p < 34 && Math.abs(k.y - me.y) < 14) { k.x += (px / Math.max(1, p)) * (34 - p) * dt * 2; k.z += (pz / Math.max(1, p)) * (34 - p) * dt * 2; }
      if (k.want && Math.hypot(d, k.want.y - k.y) < 14) { k.want.here = false; k.want = null; k.got++; }
    }
  }
}
