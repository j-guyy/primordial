import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { bed, ledge, WALL, type Builder, type Wall } from './tide.ts';
import { mode } from './mode.ts';

/**
 * The parts of an Austroptyctodus life that belong to it alone, with nothing drawn: tiny snails that clamp down when somebody rushes at them, a male that wants to be kept up with, and a birth under the eye of a hunter.
 * That mothers of its kind carried three young is known from a fossil. That young were born tail first, how they mated and how a mother hid are our guess.
 */
type P3 = { x: number; y: number; z: number };

export interface Grazer extends P3 { out: number; shut: number; gone: number; seed: number; home: Builder | null; side: number }
/** How near a mouth has to come, and how fast a fish may be so that they stay out, as a share of its easy pace. */
export const NIP = 4.6, CALM = 0.78;
/** Tiny snails on the stems of the thickets. They creep about with their foot out, and clamp down for a while when a fish rushes at them. */
export class Grazers {
  readonly list: Grazer[]; /** How far out the surface of a stem is on this side and at this height, or 0 if there is a gap. */ skin: (c: Builder, side: number, y: number) => number = (c) => c.r * 0.86; private far = 0; private wall: Wall; private rand: () => number;
  constructor(wall: Wall, count = 40, rand: () => number = Math.random) { this.wall = wall; this.rand = rand; this.list = Array.from({ length: count }, () => ({ x: 0, y: -9999, z: 0, out: 1, shut: 0, gone: 0, seed: rand() * 9, home: null, side: 0 })); }
  private put(g: Grazer, stems: Builder[]): void { for (let k = 0; k < 12; k++) { const c = stems[Math.floor(this.rand() * stems.length)]; if (!c || this.list.some((o) => o !== g && o.home === c)) continue; g.home = c; g.side = this.rand() * 6.283; g.y = bed(c.x, c.z) + c.h * lerp(0.35, 0.72, this.rand()); this.far = this.skin(c, g.side, g.y); if (!this.far) { g.home = null; continue; } g.shut = 0; g.out = 1; g.x = c.x + Math.sin(g.side) * this.far; g.z = c.z + Math.cos(g.side) * this.far; return; } g.gone = 3; }
  gather(me: { x: number; z: number }): void { const s = this.near(me); for (const g of this.list) { g.gone = 0; g.home = null; } for (const g of this.list) this.put(g, s); }
  private near(me: { x: number; z: number }): Builder[] { return this.wall.colonies.filter((c) => c.thicket >= 0 && Math.hypot(c.x - me.x, c.z - me.z) < 190); }
  /** `rush` is the speed of the player as a share of its easy pace. Returns how many have just clamped down in front of its mouth. */
  update(dt: number, me: P3, rush: number, mouth: P3): number {
    let shut = 0, stems: Builder[] | null = null;
    for (const g of this.list) {
      if (g.gone > 0 || !g.home || Math.hypot(g.x - me.x, g.z - me.z) > 230) { if ((g.gone -= dt) <= 0) this.put(g, stems ??= this.near(me)); continue; }
      const d = Math.hypot(g.x - mouth.x, g.y - mouth.y, g.z - mouth.z); if (d < 13 && rush > CALM) { if (g.shut <= 0 && d < 9) shut++; g.shut = 1.8; } g.shut = Math.max(0, g.shut - dt); g.out = damp(g.out, g.shut > 0 ? 0 : 1, g.shut > 0 ? 12 : 3, dt);
    } return shut;
  }
  /** The nearest one that has its foot out, or any. */
  closest(p: P3, reach: number, open = true): Grazer | null { let best: Grazer | null = null, d = reach; for (const g of this.list) { if (g.gone > 0 || !g.home || (open && g.out < 0.5)) continue; const k = Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z); if (k < d) { d = k; best = g; } } return best; }
  take(g: Grazer): void { g.gone = 16 + this.rand() * 10; g.home = null; g.y = -9999; }
}

/** How far a male lets the player be while they swim as a pair, how long each round takes, and how fast he swims in it. */
export const PAIR = 42, ROUND = 7, PACES = [26, 31, 36];
/**
 * The male. He waits until he is found, and then swims off along the wall. Whoever stays at his side and turns when he turns is accepted after three rounds. He shivers for a moment before he turns.
 */
export class Suitor {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; turn = 0; phase = 0; shiver = 0; round = 0; fill = 0; met = false; done = false; /** Whether the player keeps up right now. */ close = false; private left = 2; private way = 1; private lift = 0; private aim = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  /** Puts him this far along the wall. */
  place(x: number, level: number): void { this.x = clamp(x, -WALL * 0.6, WALL * 0.6); this.met = this.done = this.close = false; this.round = this.fill = 0; this.y = this.height(level); this.z = ledge(this.x, this.y - 24); this.yaw = this.aim = Math.PI / 2; this.speed = 8; }
  private height(level: number): number { return clamp(Math.max(level + 62, -175) + this.lift, -230, -34); }
  update(dt: number, me: P3 & { yaw: number; speed: number }, level: number): 'met' | 'turns' | 'round' | 'done' | null {
    let told: ReturnType<Suitor['update']> = null; const d = Math.hypot(me.x - this.x, me.y - this.y, me.z - this.z); this.left -= dt;
    if (!this.met && d < 60) { this.met = true; this.left = 2.4; this.way = Math.cos(me.yaw - Math.PI / 2) >= 0 ? 1 : -1; told = 'met'; }
    // A leg along the wall, a shiver, and then the other way, up or down.
    if (this.left <= 0) { if (this.shiver <= 0 && this.met) { this.shiver = 1; this.left = 0.7 * mode.warn; told = 'turns'; } else { this.shiver = 0; if (this.rand() < (this.met ? 0.62 : 0.4)) this.way = -this.way; this.lift = (this.rand() - 0.5) * (this.met ? 44 + this.round * 14 : 10); this.left = this.met ? lerp(3.6, 2.4, this.round / 2) + this.rand() * 1.1 : 3; } }
    if (Math.abs(this.x) > WALL * 0.68) this.way = -Math.sign(this.x);
    const wait = this.met && d > 95 ? 0.25 : d > PAIR ? 0.62 : 1, pace = (this.met ? PACES[Math.min(2, this.round)] : 9) * wait, gy = this.height(level), gz = ledge(this.x + this.way * 20, gy - 24), up = Math.max(-1, Math.min(1, (gz - this.z) / 26)); this.aim = Math.atan2(this.way, up * 0.8);
    this.turn = damp(this.turn, clamp(wrapAngle(this.aim - this.yaw) * 3, -2.4, 2.4), 6, dt); this.yaw += this.turn * dt; this.speed = damp(this.speed, pace, 2, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y += clamp((gy - this.y) * 1.2, -24, 24) * dt; this.y = Math.max(this.y, bed(this.x, this.z) + 12); this.phase += dt * (3 + this.speed * 0.13);
    // At his side counts, in front of him or behind him does not matter; but the player has to swim his way.
    this.close = this.met && !this.done && d < PAIR && me.speed > 10 && Math.abs(wrapAngle(me.yaw - this.yaw)) < 0.85; if (this.met && !this.done) { this.fill = clamp(this.fill + (this.close ? dt / ROUND : -dt / 60)); if (this.fill >= 1) { this.round++; this.fill = 0; told = this.round >= 3 ? 'done' : 'round'; this.done = this.round >= 3; } } return told;
  }
}

export type Gaze = 'away' | 'turning' | 'on';
/** How long all pushing takes for one young, and how long a mother can push without a rest. */
export const LABOUR = 7.5, WIND = 3.4, BROOD = 3;
/**
 * The birth. A hunter circles the thicket. While it looks away the mother can push; whoever pushes under its eye is noticed. Pushing tires her, so holding on without a rest gets nowhere.
 * From the second young on, it sometimes turns its head and looks away again.
 */
export class Birth {
  born = 0; /** How far the young that is coming is out, 0 to 1. */ push = 0; gaze: Gaze = 'away'; left = 3.4; strength = 1; spent = false; /** How close it is to finding her, 0 to 1. */ alarm = 0; /** Where it is on its way round, in radians, and how far from the thicket, 0 near to 1 far. */ around = 0; private way = 1; private trick = false; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get done(): boolean { return this.born >= BROOD; }
  update(dt: number, pushing: boolean): 'turns' | 'looks' | 'away' | 'feint' | 'spotted' | 'born' | 'done' | 'spent' | null {
    if (this.done) return null; let told: ReturnType<Birth['update']> = null; this.left -= dt; const hard = this.born / (BROOD - 1);
    if (this.spent && this.strength > 0.5) this.spent = false; const work = pushing && !this.spent; this.strength = clamp(this.strength + (work ? -dt / WIND : dt / 2.6)); if (work && this.strength <= 0) { this.spent = true; told = 'spent'; }
    if (this.left <= 0) {
      if (this.gaze === 'away') { this.gaze = 'turning'; this.left = 0.8 * mode.warn; this.trick = this.born > 0 && this.rand() < 0.34; told = 'turns'; }
      else if (this.gaze === 'turning' && !this.trick) { this.gaze = 'on'; this.left = 1.5 + this.rand() * 1.5; told = 'looks'; }
      else { told = this.gaze === 'turning' ? 'feint' : 'away'; this.gaze = 'away'; this.left = lerp(3.4, 2.3, hard) + this.rand() * 0.9; if (this.rand() < 0.5) this.way = -this.way; }
    }
    // It swims to and fro while it looks for something else, and stops to stare.
    this.around += (this.gaze === 'away' ? this.way * 0.34 : 0) * dt; if (Math.abs(this.around) > 0.62) this.way = -Math.sign(this.around);
    if (this.gaze === 'on' && work) { this.alarm += dt / (0.6 * mode.warn); if (this.alarm >= 1) { this.alarm = 0; this.push = Math.max(0, this.push - 0.45); this.left = 1.6; return 'spotted'; } } else this.alarm = Math.max(0, this.alarm - dt / 1.6);
    if (work) { this.push += dt / LABOUR; if (this.push >= 1) { this.push = 0; this.born++; return this.done ? 'done' : 'born'; } } else this.push = Math.max(0, this.push - dt / 60); return told;
  }
}

export interface Pup extends P3 { yaw: number; speed: number; phase: number; age: number; seed: number }
/** The newborn. Each hangs at its mother's side for a moment, and at the end they all swim off into the stems. */
export class Litter {
  readonly list: Pup[] = []; /** The last of them is leaving. */ off = false;
  add(at: P3, yaw: number): void { this.list.push({ ...at, yaw, speed: 6, phase: 0, age: 0, seed: this.list.length * 2.1 }); }
  update(dt: number, mother: P3 & { yaw: number; length: number }, home: { x: number; z: number }, t: number): void {
    this.list.forEach((p, i) => {
      p.age += dt; const a = t * 0.5 + p.seed, R = mother.length * 0.55, out = this.off && p.age > i * 1.6, g = out ? { x: home.x + Math.sin(p.seed) * 14, y: bed(home.x, home.z) + 9, z: home.z + Math.cos(p.seed) * 14 } : { x: mother.x + Math.sin(mother.yaw + 1.4 + 0.5 * Math.sin(a)) * R * (i % 2 ? 1 : -1), y: mother.y + 3 * Math.sin(a * 1.3) - 1, z: mother.z + Math.cos(mother.yaw + 1.4 + 0.5 * Math.sin(a)) * R * (i % 2 ? 1 : -1) }, dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, d = Math.hypot(dx, dz);
      const want = d > 3 ? Math.atan2(dx, dz) : p.yaw + 0.3 * Math.sin(a), pace = Math.min(out ? 22 : 16, 3 + d * 1.4) * smooth(0, 1.2, p.age); p.yaw += clamp(wrapAngle(want - p.yaw), -3 * dt, 3 * dt); p.speed = damp(p.speed, pace, 3, dt); p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt; p.y = Math.max(bed(p.x, p.z) + 2, p.y + clamp(dy * 1.5, -12, 12) * dt); p.phase += dt * (5 + p.speed * 0.4);
    });
  }
}
