import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';

/**
 * The gathering of lights, the last chapter of Pauline's life, as rules with nothing drawn. One unit is a millimetre. Its kind rises above the reef and
 * talks in light: the player calls with a flash, a stranger writes a string of lights into the dark, and the player answers by swimming along it before it
 * fades. Whenever a hunter comes, every light goes out at once. Some small relatives of today court with strings of light. That Pauline did is our guess.
 */
export type Part = 'rise' | 'call' | 'come' | 'string' | 'dark' | 'glow' | 'done';
export type News = 'there' | 'called' | 'step' | 'gone' | 'joined' | 'hunter' | 'clear' | 'bloom' | 'done';
export interface Where { x: number; y: number; z: number }
/** One light of a string. It comes on at `on` and goes out at `off`, in seconds from the start of the string. */
export interface Pulse extends Where { on: number; off: number; hit: boolean }
/** Another Pauline. `light` is how brightly it shines. */
export interface Kin extends Where { yaw: number; pitch: number; speed: number; light: number; job: 'round' | 'caller' | 'with'; seed: number }

/** How many lights each string has, how far it turns from one to the next, whether it goes left and right in turn, how much it climbs and how long each light gives. */
export const STRINGS = [{ count: 3, turn: 0.22, weave: true, climb: 4, each: 1.4 }, { count: 5, turn: 0.72, weave: false, climb: 5, each: 1.1 }, { count: 5, turn: 0.95, weave: true, climb: 1, each: 1 }, { count: 7, turn: -0.85, weave: false, climb: 5, each: 0.95 }];
const STEP = 25, GAP = 0.45, /** How close the player has to pass by a light. */ NEAR = 12.5, HIGH = 26, TOP = 64, WIDE = 105, GLOW = 9.5;
/** How long everybody stays dark at least, and how long at most. */ const DARK = [5.5, 15];

export class Gathering {
  part: Part = 'rise'; /** How many strangers have joined. */ joined = 0; time = 0; readonly pulses: Pulse[] = []; readonly kin: Kin[] = []; readonly news: News[] = []; readonly middle: Where; /** The next light to swim to. */ next = 0; private rand: () => number; private over: (x: number, z: number) => number; private tries = 0;
  /** `over` is the lowest height at which nothing stands in the way. */
  constructor(me: Where, over: (x: number, z: number) => number, count: number, rand: () => number = Math.random) {
    this.rand = rand; this.over = over; this.middle = this.above(me);
    for (let i = 0; i < count; i++) { const a = (i * 6.283) / count + rand(), d = 150 + rand() * 60, x = this.middle.x + Math.cos(a) * d, z = this.middle.z + Math.sin(a) * d; this.kin.push({ x, y: this.height(x, z, HIGH), z, yaw: a, pitch: 0, speed: 0, light: 0, job: 'round', seed: rand() * 100 }); }
  }
  /** A place some way off, on the side of the middle of the reef, so that the edge stays far away. */
  private above(me: Where): Where { const a = Math.atan2(-me.x, -me.z) + (this.rand() - 0.5), x = me.x + Math.sin(a) * 62, z = me.z + Math.cos(a) * 62; return { x, y: this.height(x, z, HIGH + 8), z }; }
  private height(x: number, z: number, up: number): number { return this.over(x, z) + 7 + up * 0.6; }
  /** After a death the others are still there, and so is everyone who had joined. */
  restart(me: Where): void { Object.assign(this.middle, this.above(me)); this.pulses.length = 0; if (this.part !== 'done') this.go('rise'); }
  private go(part: Part): void { this.part = part; this.time = 0; }
  get progress(): number { return this.part === 'done' || this.part === 'glow' ? 1 : clamp((this.joined + (this.part === 'string' ? this.next / this.pulses.length : 0) * 0.9) / STRINGS.length); }
  get task(): string { return this.part === 'dark' ? 'Everybody is dark' : this.part === 'rise' ? 'Rise to the others' : this.part === 'call' ? 'Call with a flash' : this.part === 'string' ? `Lights: ${this.next} of ${this.pulses.length}` : `Joined by ${this.joined} of ${STRINGS.length}`; }
  /** Where to go now. */
  get mark(): (Where & { label: string }) | null { if (this.part === 'rise') return { ...this.middle, label: 'The gathering' }; const p = this.part === 'string' ? this.pulses[this.next] : null; return p ? { x: p.x, y: p.y, z: p.z, label: 'Next light' } : null; }
  /** Whether a flash is a call now, and costs nothing. */ get calling(): boolean { return this.part === 'call'; }

  /** The player flashes, and somebody answers. */
  call(me: Where, yaw: number): void {
    if (this.part !== 'call') return; const S = STRINGS[Math.min(STRINGS.length - 1, this.joined)], P = this.pulses; P.length = 0; const side = this.rand() < 0.5 ? 1 : -1; let a = yaw + side * 0.35, x = me.x, z = me.z, y = Math.max(me.y, this.height(me.x, me.z, 10));
    // Towards the middle if the string would lead too far out. A string that is tried again gives a little more time.
    if (Math.hypot(x + Math.sin(a) * 60 - this.middle.x, z + Math.cos(a) * 60 - this.middle.z) > WIDE) a = Math.atan2(this.middle.x - x, this.middle.z - z);
    for (let i = 0; i < S.count; i++) {
      if (i) a += S.turn * (S.weave ? (i % 2 ? side : -side) * (i > 1 ? 1.6 : 1) : side); const d = i ? STEP : STEP * 1.2; x += Math.sin(a) * d; z += Math.cos(a) * d; const low = this.over(x, z) + 9; y = clamp(y + S.climb, low, Math.max(low, low + TOP * 0.6));
      const on = i * GAP, give = (S.each * (i + 1) + 2.4 + Math.min(4, this.tries) * 0.9) * (mode.warn * 0.6 + 0.4); P.push({ x, y, z, on, off: on + give, hit: false });
    }
    this.next = 0; let best: Kin | null = null, near = 1e9; for (const k of this.kin) if (k.job === 'round') { const q = Math.hypot(k.x - P[0].x, k.z - P[0].z); if (q < near) { near = q; best = k; } } if (best) best.job = 'caller'; this.news.push('called'); this.go('come');
  }
  private get caller(): Kin | undefined { return this.kin.find((k) => k.job === 'caller'); }
  /** The hunter has gone, or has caught somebody. */ private free = false;
  passed(): void { this.free = true; }

  /** `light` is how brightly the player shines, `hunters` whether anything hunts here at all. */
  update(dt: number, me: Where & { yaw: number }, hunters: boolean): void {
    this.time += dt; const P = this.pulses;
    if (this.part === 'rise') { if (Math.hypot(me.x - this.middle.x, me.z - this.middle.z) < 26 && Math.abs(me.y - this.middle.y) < 24) { this.news.push('there'); this.go('call'); } }
    else if (this.part === 'come') { const c = this.caller; if (this.time > 0.7 && (!c || Math.hypot(c.x - P[0].x, c.z - P[0].z) < 9 || this.time > 2.6)) { if (c) Object.assign(c, { x: P[0].x, y: P[0].y, z: P[0].z }); this.go('string'); } }
    else if (this.part === 'string') {
      // The light after the next one counts as well, so that cutting a corner is no mistake.
      for (let i = this.next; i < Math.min(P.length, this.next + 2); i++) { const p = P[i]; if (this.time < p.on || Math.hypot(p.x - me.x, (p.y - me.y) * 0.75, p.z - me.z) > NEAR) continue; for (let k = this.next; k <= i; k++) P[k].hit = true; this.next = i + 1; this.news.push('step'); break; }
      if (this.next >= P.length) { this.tries = 0; this.joined++; const c = this.caller; if (c) c.job = 'with'; this.news.push('joined'); if (this.joined >= STRINGS.length) { this.news.push('bloom'); this.go('glow'); } else if (hunters) { this.free = false; this.go('dark'); } else this.go('call'); }
      else if (this.time > P[this.next].off) { this.tries++; const c = this.caller; if (c) c.job = 'round'; P.length = 0; this.news.push('gone'); this.go('call'); }
    }
    else if (this.part === 'dark') { if (this.time > 1.1 && this.time - dt <= 1.1) this.news.push('hunter'); if ((this.free && this.time > DARK[0]) || this.time > DARK[1]) { P.length = 0; this.news.push('clear'); this.go('call'); } }
    else if (this.part === 'glow' && this.time > GLOW) { this.news.push('done'); this.go('done'); }
    // The gathering drifts along with the player.
    if (this.part !== 'rise') { this.middle.x = damp(this.middle.x, me.x, 0.12, dt); this.middle.z = damp(this.middle.z, me.z, 0.12, dt); } this.swim(dt, me);
  }
  /** How brightly a light of the string shines, 0 to 1. */
  shine(i: number): number { const p = this.pulses[i], t = this.time; if (this.part === 'dark' || this.part === 'glow') return p.hit ? smooth(1, 0, t) : 0; return this.part !== 'string' || t < p.on ? 0 : p.hit ? 1 : smooth(p.on, p.on + 0.25, t) * lerp(0.35, 1, smooth(p.off, p.off - 3.5, t)) * smooth(p.off + 0.4, p.off, t); }

  private swim(dt: number, me: Where): void {
    let w = 0; const up = this.part === 'glow' || this.part === 'done' ? this.time : 0;
    this.kin.forEach((k, i) => {
      const dark = this.part === 'dark'; let to: Where, pace = 26, want = dark ? 0 : 0.55;
      if (k.job === 'caller') { const n = this.part === 'string' ? Math.min(this.pulses.length - 1, Math.floor(this.time / GAP)) : 0, last = this.pulses[this.pulses.length - 1]; to = this.part === 'string' && this.time > last.on + 0.5 ? { x: last.x, y: last.y + 5, z: last.z } : this.pulses[n]; pace = this.part === 'come' ? 130 : 68; want = 1; }
      else if (k.job === 'with') { const q = this.clock * 0.75 + (w++ * 6.283) / Math.max(1, this.joined), r = up ? 26 + up * 2 : 27; to = { x: me.x + Math.sin(q) * r, y: me.y + 5 * Math.sin(q * 1.3 + i) + 2, z: me.z + Math.cos(q) * r }; pace = 62; }
      else { const q = this.clock * (0.16 + 0.05 * Math.sin(k.seed)) + k.seed, r = 62 + 34 * Math.sin(k.seed * 1.7 + this.clock * 0.07), x = this.middle.x + Math.sin(q) * r, z = this.middle.z + Math.cos(q) * r; to = { x, y: this.height(x, z, 14 + 34 * (0.5 + 0.5 * Math.sin(k.seed * 3 + this.clock * 0.2))) + up * 3, z }; want *= 0.35 + 0.65 * smooth(-0.2, 0.6, Math.sin(this.clock * 1.6 + k.seed * 9)); }
      const dx = to.x - k.x, dz = to.z - k.z, d = Math.hypot(dx, dz), turn = wrapAngle(Math.atan2(dx, dz) - k.yaw); if (d > 2) k.yaw += clamp(turn, -5 * dt, 5 * dt); k.speed = damp(k.speed, Math.min(pace, d * 2.4) * (dark ? 0.12 : 1) * Math.max(0.25, Math.cos(turn)), 4, dt);
      k.x += Math.sin(k.yaw) * k.speed * dt; k.z += Math.cos(k.yaw) * k.speed * dt; const rise = clamp((to.y - k.y) * 1.8, -40, 40) * (dark ? 0.15 : 1); k.y = Math.max(k.y + rise * dt, this.over(k.x, k.z) + 5); k.pitch = damp(k.pitch, clamp(Math.atan2(rise, Math.max(14, k.speed)), -0.8, 0.8), 4, dt); k.light = damp(k.light, want, want < k.light ? 7 : 3, dt);
    }); this.clock += dt;
  }
  private clock = 0;
}
