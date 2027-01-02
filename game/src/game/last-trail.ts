import { clamp, damp, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Spot } from './basin.ts';
import { half, middle, PLAINLY, smells, type Bed } from './karoo.ts';
import { mode } from './mode.ts';
import type { Scent, Valley, Walker } from './valley.ts';

/**
 * The last hunt in the valley: one big plant eater is left, and one hunter. It walks from dusk to dawn, stops and looks back, and at the last pool it turns round. No graphics here.
 * That such a hunt ever happened is our story. What is known is that both were here close to the end, and that both were gone soon after.
 */
const on = (z: number, off: number): Spot => ({ x: middle(z) - half(z) - off, z });
/** Where it stops on its way, and then the pool. */ export const WAY: Spot[] = [on(340, 1650), on(-480, 1450), on(-880, 800), on(-420, 210), on(330, 420), on(880, 260)];
export const POOL: Spot = { x: middle(1180) - half(1180) * 0.42, z: 1180 };
/** How high the water still stands: a few pools in the bed. */ export const SHRUNK = -50;
/** How many bites bring it down. */ export const BITES = 3;
export type Tale = 'looks' | 'walks' | 'spotted' | 'paws' | 'charges' | 'passed' | 'rammed' | 'turns' | 'spent' | 'bitten' | 'down' | 'deep' | 'dawn' | 'rests';
/** How long it walks between two looks, and how long a look lasts. */ const WALK = 11, LOOK = 3.4;

export class Trail {
  readonly valley: Valley; readonly bed: Bed; readonly news: Tale[] = []; leg = 0; mood: 'walk' | 'look' | 'paws' | 'charge' | 'blown' | 'bay' | 'down' = 'walk'; timer = WALK; /** How sure it is that it is followed: 0 to 1. */ sure = 0; bites = 0; /** How far the night has gone: 0 at dusk, 1 at sunrise. */ night = 0; charges = 0; /** The last prints that the hunter has come across. */ prints: { x: number; z: number; t: number }[] = []; private aim = 0; private struck = false; /** Whether it can be bitten now: after a charge that missed, once. */ open = false; private clock = 0; private told = new Set<Tale>();
  constructor(valley: Valley, bed: Bed) { this.valley = valley; this.bed = bed; }
  get prey(): Walker { return this.valley.dapto; }
  get atBay(): boolean { return this.leg >= WAY.length; }
  /** Starts again from the place that it had reached. */
  get vulnerable(): boolean { return this.atBay && this.mood === 'blown' && this.open; }
  begin(): void {
    this.open = false;
    const w = this.prey, a = this.leg > 0 ? WAY[Math.min(this.leg, WAY.length) - 1] : WAY[0], b = this.atBay ? POOL : WAY[Math.max(1, this.leg)]; if (!this.leg) this.leg = 1; const at = this.atBay ? POOL : a; Object.assign(w, { x: at.x, z: at.z, yaw: Math.atan2(b.x - at.x, b.z - at.z) || 0, speed: 0, harm: 0, down: 0, gone: 0, lame: 1, mood: 'led' }); w.y = this.bed(w.x, w.z); this.mood = this.atBay ? 'bay' : 'walk'; this.timer = this.atBay ? 2.5 : WALK; this.sure = 0; this.struck = false; this.prints.length = 0;
  }
  /** Where the hunter begins: a little way down the wind, behind it. */
  get start(): Spot & { yaw: number } { const w = this.prey, d = this.atBay ? 620 : 560, a = this.atBay ? Math.atan2(WAY[WAY.length - 1].x - w.x, WAY[WAY.length - 1].z - w.z) : w.yaw + Math.PI; return { x: w.x + Math.sin(a) * d, z: w.z + Math.cos(a) * d, yaw: a + Math.PI }; }
  /** Which way the wind blows tonight: mostly from the prey to the hunter, but it turns on some of the way. */
  get wind(): number { const i = Math.min(this.leg, WAY.length), a = WAY[Math.min(i, WAY.length) - 1], b = i < WAY.length ? WAY[i] : POOL; return Math.atan2(a.x - b.x, a.z - b.z) + [0, 0.1, 0.9, -0.2, -0.9, 0.2, 0][i] + 0.25 * Math.sin(this.clock / 7); }
  private tell(t: Tale, once = false): void { if (once) { if (this.told.has(t)) return; this.told.add(t); } this.news.push(t); }

  /** One step. Gives back true when it has run the player down. */
  update(dt: number, me: Scent): boolean {
    const w = this.prey, V = this.valley, d = near(w, me), to = Math.atan2(me.x - w.x, me.z - w.z), off = Math.abs(wrapAngle(to - w.yaw)), quick = me.speed / me.L; this.clock += dt; this.timer -= dt; w.ease(dt); w.lame = 1; w.crouch = 0; w.turn = 0;
    const part = clamp((this.leg - 1 + (this.atBay ? 0 : 1 - clamp(near(w, WAY[Math.min(this.leg, WAY.length - 1)]) / 1000))) / (WAY.length - 1)) * 0.86 + 0.045 * Math.min(3, this.charges + this.bites), was = this.night; this.night = Math.max(this.night, damp(this.night, clamp(part), 0.5, dt)); if (was < 0.3 && this.night >= 0.3) this.tell('deep', true); if (was < 0.86 && this.night >= 0.86) this.tell('dawn', true);
    const last = this.prints[this.prints.length - 1]; if (!last || near(last, w) > 90) { this.prints.push({ x: w.x, z: w.z, t: this.clock }); if (this.prints.length > 60) this.prints.shift(); }
    if (this.mood === 'down') { w.down = 1; w.speed = 0; return false; }
    // What it notices: a shape that moves while it looks back, steps that run close behind, and the smell of a hunter on the wind.
    if (this.mood === 'walk' || this.mood === 'look') {
      const still = me.crouch > 0.6 && quick < 0.12, seen = this.mood === 'look' && !me.hidden && !still && d < 1250 ? 0.5 + 0.9 * clamp(quick) : this.mood === 'look' && still && d < 330 && !me.hidden ? 0.5 : 0, heard = d < 230 + 330 * smooth(0.9, 1.7, quick) ? 0.5 : 0, smelled = 0.55 * smells(w, me, V.wind, 800); const n = (seen + heard + smelled) * mode.sight; this.sure = clamp(this.sure + dt * (me.safe ? -0.3 : n > 0.05 ? n : -0.16));
      if (this.sure >= 1) { this.tell('spotted'); this.turnOn(); return false; }
    }
    const fast = 74;
    if (this.mood === 'walk') {
      const q = WAY[this.leg], far = near(w, q); w.go(dt, this.bed, V.level, Math.atan2(q.x - w.x, q.z - w.z), d > 1150 ? 30 : fast, 1.3); w.nod = -0.28 + 0.06 * Math.sin(this.clock * 2); if (far < 90) { this.leg++; this.timer = Math.min(this.timer, 0.2); if (this.atBay) { this.mood = 'bay'; this.timer = 60; this.tell('turns'); return false; } } if (this.timer <= 0) { this.mood = 'look'; this.timer = LOOK; this.tell('looks'); } return false;
    }
    if (this.mood === 'look') { // It turns its whole body: its neck is short.
      const back = Math.atan2(me.x - w.x, me.z - w.z); w.go(dt, this.bed, V.level, this.timer > LOOK - 0.8 ? w.yaw : w.yaw + clamp(wrapAngle(back - w.yaw), -0.9, 0.9) * 0.5, 0); w.look = clamp(wrapAngle(back - w.yaw), -1, 1); w.nod = 0.35; if (this.timer <= 0) { this.mood = 'walk'; this.timer = WALK; this.tell('walks'); } return false;
    }
    if (this.mood === 'bay') { // Down to the pool, and there it waits for whoever comes.
      const far = near(w, POOL); if (far > 60 && !this.charges) { w.go(dt, this.bed, V.level, Math.atan2(POOL.x - w.x, POOL.z - w.z), fast); return false; } this.face(dt, to); w.nod = 0.1; if ((d < 560 && off < 0.5 && !me.safe) || d < 300) this.turnOn(); return false;
    }
    if (this.mood === 'paws') { this.face(dt, to, 3.4); w.nod = -0.55 + 0.1 * Math.sin(this.clock * 16); w.jaw = 0.5; if (this.timer > (this.charges ? 0.28 : 0.45) * mode.warn) this.aim = to; if (this.timer <= 0) { this.mood = 'charge'; this.timer = clamp(d / 330 + 0.55, 0.8, 2.2); this.struck = false; this.charges++; this.tell('charges'); } return false; }
    if (this.mood === 'charge') {
      w.go(dt, this.bed, V.level + 400, this.aim, 350, 0.8); w.yaw = this.aim; w.nod = -0.5; const m = w.mouth, hit = !this.struck && !me.safe && (Math.hypot(m.x - me.x, m.z - me.z) < w.L * 0.1 + me.L * 0.2 || d < w.L * 0.16 + me.L * 0.16); if (hit) { this.struck = true; this.tell('rammed'); this.timer = Math.min(this.timer, 0.3); } if (this.timer <= 0) { if (!this.struck) this.tell('passed'); this.mood = 'blown'; this.open = this.atBay && !this.struck; this.timer = !this.atBay ? 3 : this.struck ? 1.6 : 3.4; } return hit;
    }
    w.go(dt, this.bed, V.level, w.yaw, 0); w.nod = -0.5 + 0.12 * Math.sin(this.clock * 7); w.jaw = 0.5 + 0.3 * Math.sin(this.clock * 7); w.crouch = 0.35; if (this.timer <= 0) { this.open = false; this.sure = 0.25; if (this.atBay) { this.mood = 'bay'; this.timer = 9; } else { this.mood = 'walk'; this.timer = WALK; } } return false;
  }
  private face(dt: number, to: number, rate = 1.9): void { const w = this.prey, k = clamp(wrapAngle(to - w.yaw) * 3, -rate, rate); w.turn = k; w.yaw = wrapAngle(w.yaw + k * dt); w.speed = damp(w.speed, 0, 6, dt); w.y = this.bed(w.x, w.z); }
  private turnOn(): void { this.mood = 'paws'; this.timer = (!this.charges ? 1.45 : this.atBay ? 0.85 : 1) * mode.warn; this.tell('paws'); }
  /** The hunter bites here. What comes of it. */
  bite(m: Spot, L: number): 'none' | 'early' | 'hit' | 'down' {
    const w = this.prey, d = Math.hypot(m.x - w.x, m.z - w.z) - w.L * 0.26; if (d > L * 0.26) return 'none'; if (this.mood === 'blown' && this.atBay && !this.open) return 'none'; if (!this.vulnerable) { this.sure = 1; return 'early'; }
    this.open = false; this.bites++; w.jaw = 1; if (this.bites >= BITES) { this.mood = 'down'; w.harm = 1; w.down = 1; this.tell('down'); return 'down'; } this.tell('bitten'); this.timer = 1.5; return 'hit';
  }
  /** Where to go: the freshest prints that are still ahead, or the prey once it is close. */
  mark(me: Spot): Spot { const w = this.prey; if (near(w, me) < 900 || this.atBay) return w; return this.prints.find((p) => near(p, me) > 160 && near(p, w) < near(me, w) - 120) ?? w; }
}
/** On the plain, above the bed of the river. */ export const high = (y: number): boolean => y > PLAINLY * 0.5;
