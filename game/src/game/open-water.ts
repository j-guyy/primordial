import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';
import { bed, ledge, WALL } from './tide.ts';

/**
 * The life of an Eastmanosteus as rules, with nothing drawn: a shoal to hide in, the same shoal hunted from below, big prey that has to be slashed in passes, and a rival at the kill.
 * Fossils show its armour, its slicing jaws and its size. No meal of it is known, and its way of life has only been compared to that of a reef shark. Everything it does here is our guess.
 */
type P3 = { x: number; y: number; z: number };
export const EAST_FULL = 140;
export const EAST_STAGES: Stage[] = [{ name: 'Young', length: 14, food: 12 }, { name: 'Half grown', length: 45, food: 7 }, { name: 'Nearly grown', length: 95, food: 10 }, { name: 'Grown', length: 140, food: 15 }, { name: 'Over the crest', length: 140, food: 0 }];
export const SHELTERED = 0, BELOW = 1, SLASHER = 2, SQUEEZE = 3;

export interface Mate extends P3 { ox: number; oy: number; oz: number; yaw: number; speed: number; length: number; phase: number; seed: number; state: 'in' | 'stray' | 'gone'; left: number }
/** Something small that the shoal drives out of the reef. It darts, and is back in a crack within seconds. */
export interface Hopper extends P3 { yaw: number; speed: number; left: number; length: number; seed: number; phase: number }
export type Turn = 'swim' | 'warn' | 'bolt';
/** What a shoal is like: how many, how long each, how wide, how high over the wall, and how fast. */
export interface Habit { many: number; long: [number, number]; wide: number; high: number; pace: number; flush: boolean }
export const SHELTER: Habit = { many: 15, long: [20, 26], wide: 40, high: 19, pace: 21, flush: true }, ABOVE: Habit = { many: 16, long: [20, 26], wide: 36, high: 92, pace: 20, flush: false }, PRESSED: Habit = { many: 18, long: [20, 28], wide: 44, high: 40, pace: 24, flush: false };
/** Seconds that a turn is announced by a flick of every tail. */
export const FLICK = 0.9;
/** A shoal that swims along the wall. It turns now and then, and shows it beforehand. */
export class Shoal implements P3 {
  x = 0; y = 0; z = 0; way = 1; yaw = Math.PI / 2; mood: Turn = 'swim'; left = 6; /** How far it swims over its usual height, and where it is going to. */ lift = 0; private aim = 0; /** 0 to 1: how much it has noticed of a hunter. */ alarm = 0; bolt = 0; readonly fish: Mate[]; readonly hoppers: Hopper[] = []; readonly habit: Habit; private rand: () => number; private next = 1; private nextWay = 1; private nextAim = 0;
  constructor(habit: Habit, rand: () => number = Math.random) { this.habit = habit; this.rand = rand; this.fish = Array.from({ length: habit.many }, (_, i) => { const a = i * 2.4, r = Math.sqrt((i + 0.6) / habit.many); return { x: 0, y: -9999, z: 0, ox: Math.cos(a) * r, oz: Math.sin(a) * r * 0.75, oy: (rand() * 2 - 1) * 0.42 * (1 - r * 0.4), yaw: 0, speed: 0, length: lerp(...habit.long, rand()), phase: rand() * 9, seed: rand() * 9, state: 'in', left: 0 } satisfies Mate; }); }
  private home(level: number): void { const top = 30 + this.habit.high, y = clamp(-150 + this.lift, Math.max(-300, level + 34), top); this.y = y; this.z = ledge(this.x, y - this.habit.high); }
  place(x: number, way: number, level: number): void { this.x = x; this.way = way; this.lift = this.aim = 0; this.mood = 'swim'; this.left = 5; this.alarm = 0; this.hoppers.length = 0; this.home(level); this.yaw = way * Math.PI / 2; for (const f of this.fish) { f.state = 'in'; const s = this.spot(f); f.x = s.x; f.y = s.y; f.z = s.z; f.yaw = this.yaw; f.speed = this.habit.pace; } }
  private spot(f: Mate): P3 { const R = this.habit.wide, s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = this.x + (s * f.oz + c * f.ox) * R, z = this.z + (c * f.oz - s * f.ox) * R; return { x, y: Math.max(bed(x, z) + f.length * 0.25 + 2, this.y + f.oy * R), z }; }
  /** How deep inside the shoal a place is: 1 in the middle, 0 at its edge, below 0 outside. */
  inside(p: P3): number { const R = this.habit.wide + 8; return 1 - Math.hypot(p.x - this.x, (p.y - this.y) * 1.25, p.z - this.z) / R; }
  /** How steeply below the shoal somebody is, as an angle: a right angle is straight underneath. */
  under(p: P3): number { return Math.atan2(this.y - p.y, Math.hypot(p.x - this.x, p.z - this.z)); }
  /** Off in a rush. One of them may lose the others. */
  scatter(from: P3, stray = true): Mate | null {
    this.mood = 'bolt'; this.bolt = 3.4; this.alarm = 1; this.way = Math.sign(this.x - from.x) || this.way; this.left = 3.4; if (!stray) return null; let best: Mate | null = null, d = 1e9; for (const f of this.fish) { if (f.state !== 'in') continue; const k = Math.hypot(f.x - from.x, f.y - from.y, f.z - from.z) * (0.8 + this.rand() * 0.5); if (k < d) { d = k; best = f; } } if (best) { best.state = 'stray'; best.left = 15; best.yaw = Math.atan2(best.x - from.x, best.z - from.z); } return best;
  }
  take(f: Mate): void { f.state = 'gone'; f.left = 7 + this.rand() * 5; f.y = -9999; }
  /** `me` may be a hunter of this shoal (`feared`) or swim along with it. Returns what it has just done. */
  update(dt: number, t: number, level: number, me: P3 & { length: number; speed: number }, feared: boolean, floor: (x: number, z: number) => number = bed): 'warn' | 'turn' | 'seen' | null {
    const H = this.habit; let told: 'warn' | 'turn' | 'seen' | null = null; const d = Math.hypot(me.x - this.x, me.y - this.y, me.z - this.z);
    if (feared && this.mood !== 'bolt') {
      // From the dark straight below nobody is seen. At the same height, and the more so at speed, everybody is.
      const clear = clamp(1.25 - this.under(me) / 0.72), near = clamp(1.25 - d / 210), rate = clear * near * (0.35 + me.speed / 70) * mode.sight; this.alarm = clamp(this.alarm + (rate > 0.05 ? rate * 0.75 : -0.28) * dt); if (this.alarm >= 1) { this.scatter(me, false); told = 'seen'; }
    } else if (this.mood !== 'bolt') this.alarm = Math.max(0, this.alarm - dt * 0.3);
    if ((this.left -= dt) <= 0) {
      if (this.mood === 'swim') { this.mood = 'warn'; this.left = FLICK * mode.warn; const side = this.rand() < 0.42 || Math.abs(this.x) > WALL * 0.6; this.nextWay = Math.abs(this.x) > WALL * 0.6 ? -Math.sign(this.x) : side ? -this.way : this.way; this.nextAim = this.nextWay === this.way ? clamp(this.aim + (this.rand() < 0.5 ? -1 : 1) * (38 + this.rand() * 30), -75, 75) : this.aim; told = 'warn'; }
      else if (this.mood === 'warn') { this.mood = 'swim'; this.way = this.nextWay; this.aim = this.nextAim; this.left = 4.6 + this.rand() * 3; told = 'turn'; } else { this.mood = 'swim'; this.left = 5; this.alarm = 0.45; }
    }
    if (this.mood === 'bolt') this.bolt -= dt; const pace = this.mood === 'bolt' ? 74 : H.pace, was = { x: this.x, z: this.z }; this.lift += clamp((this.aim - this.lift) * 0.8, -15, 15) * dt; const want = this.way * Math.PI / 2, turn = wrapAngle(want - this.yaw); this.yaw += clamp(turn * 3, -2, 2) * dt; this.x = clamp(this.x + Math.sin(this.yaw) * pace * dt, -WALL * 0.72, WALL * 0.72);
    const top = 30 + H.high, y = clamp(-150 + this.lift, Math.max(-300, level + 34), top), z = ledge(this.x, y - H.high); this.y = damp(this.y, y, 1.6, dt); this.z += clamp((z - this.z) * 1.4, -pace, pace) * dt + Math.cos(this.yaw) * pace * 0.5 * dt; void was;
    for (const f of this.fish) {
      f.phase += dt * (2.2 + f.speed * 0.2); if (f.state === 'gone') { if ((f.left -= dt) <= 0) { f.state = 'in'; f.x = this.x - Math.sin(this.yaw) * 190; f.z = this.z - Math.cos(this.yaw) * 190; f.y = this.y; f.yaw = this.yaw; } continue; }
      if (f.state === 'stray') {
        // Alone it darts to and fro, and tires.
        f.left -= dt; const away = Math.atan2(f.x - me.x, f.z - me.z), e = Math.hypot(f.x - me.x, f.y - me.y, f.z - me.z), v = lerp(20, 62, clamp((f.left - 5) / 9)) * (e < 150 ? 1 : 0.5); f.yaw += clamp(wrapAngle(away + 0.9 * Math.sin(t * 2.3 + f.seed) - f.yaw) * 4, -3.2, 3.2) * dt; f.speed = damp(f.speed, v, 4, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; f.y = Math.max(floor(f.x, f.z) + f.length * 0.3 + 2, level + 8, f.y + clamp((this.y - f.y) * 0.3, -9, 9) * dt); if (f.left <= 0) f.state = 'in'; continue;
      }
      const s = this.spot(f), flick = this.mood === 'warn' ? 0.5 * Math.sin(t * 24 + f.seed) : 0, k = 1 - Math.exp(-(this.mood === 'bolt' ? 2.4 : 1.7) * dt), px = f.x, pz = f.z; let gx = s.x + 3 * Math.sin(t * 0.8 + f.seed), gz = s.z + 3 * Math.cos(t * 0.7 + f.seed), gy = s.y + 2 * Math.sin(t * 0.9 + f.seed * 2);
      // They make room for whoever swims among them, and part around a hunter.
      const dx = f.x - me.x, dy = f.y - me.y, dz = f.z - me.z, e = Math.hypot(dx, dy, dz) + 0.01, room = f.length * 0.55 + me.length * (feared ? 0.6 : 0.5); if (e < room) { const p = (feared ? 26 : 14) * (1 - e / room); gx += (dx / e) * p * 2.4; gy += (dy / e) * p; gz += (dz / e) * p * 2.4; }
      f.x += (gx - f.x) * k + Math.sin(this.yaw) * pace * dt * 0.55; f.z += (gz - f.z) * k + Math.cos(this.yaw) * pace * dt * 0.55; f.y = Math.max(floor(f.x, f.z) + f.length * 0.22 + 2, f.y + (gy - f.y) * k); const v = Math.hypot(f.x - px, f.z - pz) / Math.max(dt, 1e-3); f.speed = damp(f.speed, v, 5, dt); const look = v > 6 ? Math.atan2(f.x - px, f.z - pz) : this.yaw; f.yaw += clamp(wrapAngle(look + flick - f.yaw) * 5, -5, 5) * dt;
    }
    if (H.flush && this.mood !== 'bolt' && (this.next -= dt) <= 0 && this.hoppers.length < 7) { this.next = 0.75 + this.rand() * 0.7; const a = this.yaw + (this.rand() - 0.5) * 2, r = H.wide * (0.15 + this.rand() * 0.5), x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r; this.hoppers.push({ x, z, y: floor(x, z) + 1, yaw: this.yaw + (this.rand() - 0.5) * 1.6, speed: 34, left: 4.4, length: 3.2 + this.rand() * 1.4, seed: this.rand() * 9, phase: 0 }); }
    for (let i = this.hoppers.length - 1; i >= 0; i--) { const h = this.hoppers[i]; if ((h.left -= dt) <= 0) { this.hoppers.splice(i, 1); continue; } const hop = Math.sin(h.left * 3.1 + h.seed) > 0.45 ? 44 : 15; h.speed = damp(h.speed, hop, 7, dt); h.yaw += Math.sin(h.left * 2.3 + h.seed) * 2 * dt; h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; const g = floor(h.x, h.z), want = g + (h.left < 0.8 ? 0 : 15 + 6 * Math.sin(h.seed)); h.y = Math.max(g + 0.6, damp(h.y, want, 2.6, dt)); h.phase += dt * h.speed * 0.4; }
    return told;
  }
  /** The fish closest to a mouth. */
  near(m: P3, reach: number): Mate | null { let best: Mate | null = null, d = 1e9; for (const f of this.fish) { if (f.state === 'gone') continue; const k = Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) - f.length * 0.3; if (k < reach && k < d) { d = k; best = f; } } return best; }
  /** The small animal closest to a mouth, taken out of the water. */
  snap(m: P3, reach: number): Hopper | null { let best = -1, d = reach; this.hoppers.forEach((h, i) => { const k = Math.hypot(h.x - m.x, h.y - m.y, h.z - m.z); if (k < d) { d = k; best = i; } }); return best < 0 ? null : this.hoppers.splice(best, 1)[0]; }
  get stray(): Mate | null { return this.fish.find((f) => f.state === 'stray') ?? null; }
}

export const WOUNDS = 3, CHUNKS = 4;
/**
 * Prey nearly half as long as its hunter. It turns to face whoever comes, and slips aside from an attack that it sees. It has to be cut from behind or from the side, at full speed, again and again. Every cut slows it, and it leaves a trail.
 */
export class Bleeder implements P3 {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; phase = 0; readonly length = 46; wounds = 0; state: 'swim' | 'flee' | 'dead' | 'gone' = 'gone'; left = 0; chunks = CHUNKS; readonly trail: (P3 & { age: number })[] = []; private drip = 0; private turn = 1; private rand: () => number; private goal = 0; /** It keeps its eye on a hunter for a few seconds, then swims on for a few: above 0 it looks. */ private heed = 2.4;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  place(x: number, level: number): void { this.x = clamp(x, -WALL * 0.68, WALL * 0.68); const y = Math.max(-170, level + 60); this.z = ledge(this.x, y - 50); this.y = y; this.yaw = this.rand() < 0.5 ? 1.57 : -1.57; this.turn = Math.sign(this.yaw); this.wounds = 0; this.state = 'swim'; this.speed = 24; this.chunks = CHUNKS; this.trail.length = 0; this.goal = 0; }
  /** How much it has its face to somebody: 1 is straight at them. */
  faces(p: P3): number { return Math.cos(wrapAngle(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw)); }
  /** Somebody cuts at it in passing. */
  slash(from: P3): 'parry' | 'cut' | 'dead' | null { if (this.state !== 'swim' && this.state !== 'flee') return null; if (this.faces(from) > 0.62) { this.state = 'flee'; this.left = 1.4; this.goal = this.yaw + (this.rand() < 0.5 ? -1.8 : 1.8); return 'parry'; } this.wounds++; this.drip = 0; if (this.wounds >= WOUNDS) { this.state = 'dead'; return 'dead'; } this.state = 'flee'; this.left = 4.5; this.goal = Math.atan2(this.x - from.x, this.z - from.z); return 'cut'; }
  eat(): boolean { if (--this.chunks > 0) return false; this.state = 'gone'; this.left = 3; return true; }
  update(dt: number, t: number, level: number, me: P3, floor: (x: number, z: number) => number = bed): void {
    for (let i = this.trail.length - 1; i >= 0; i--) if ((this.trail[i].age += dt) > 20) this.trail.splice(i, 1); if (this.state === 'gone') { this.left -= dt; return; }
    const g = floor(this.x, this.z); if (this.state === 'dead') { this.speed = damp(this.speed, 0, 2, dt); this.y = Math.max(g + this.length * 0.1, this.y - 34 * dt); return; }
    const d = Math.hypot(me.x - this.x, me.y - this.y, me.z - this.z), at = Math.atan2(me.x - this.x, me.z - this.z), slow = 1 - this.wounds * 0.2; let want = this.goal, pace = 24, rate = 1.25 * slow;
    if (this.state === 'flee') { this.left -= dt; want = this.goal + 0.5 * Math.sin(t * 2.4); pace = 88 * slow; rate = 3; if (this.left <= 0) this.state = 'swim'; }
    else if (d < 190 && (this.heed -= dt) > -3.2) { if (this.heed > 0) { want = at; pace = 9; } else { want = at + 2.7 * this.turn; pace = 30; } } else { this.heed = 1.6 + this.rand() * 1.4; if (Math.abs(this.x) > WALL * 0.62) this.turn = -Math.sign(this.x); want = this.turn * 1.57; }
    // It keeps to the wall, and out of the poison.
    const y = clamp(this.y + (d < 240 ? (me.y - this.y) * 0.25 * dt : 0), Math.max(g + 26, level + 60), g + 110), edge = Math.abs(this.x) > WALL * 0.66; if (edge) want = -Math.sign(this.x) * 1.57; if (this.z > ledge(this.x, -235)) want = Math.PI + clamp(wrapAngle(want - Math.PI), -1.2, 1.2); if (g < -185) want = Math.PI + clamp(wrapAngle(want - Math.PI), -1.1, 1.1); if (this.z < -215) want = clamp(wrapAngle(want), -0.8, 0.8);
    this.yaw += clamp(wrapAngle(want - this.yaw) * 4, -rate, rate) * dt; this.speed = damp(this.speed, pace, 3.5, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = damp(this.y, y, 2.5, dt); this.phase += dt * (1.6 + this.speed * 0.13);
    if (this.wounds && (this.drip -= dt) <= 0) { this.drip = 0.22; this.trail.push({ x: this.x, y: this.y, z: this.z, age: 0 }); }
  }
}

/** Another one of its kind, drawn to a kill. It circles first. Whoever rushes at it drives it off; if nobody does, it takes its share. */
export class Rival implements P3 {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; phase = 0; jaw = 0; readonly length = 112; state: 'off' | 'come' | 'circle' | 'rob' | 'leave' = 'off'; left = 0; private angle = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get here(): boolean { return this.state !== 'off'; }
  call(at: P3): void { if (this.state !== 'off') return; const s = this.rand() < 0.5 ? -1 : 1; this.x = at.x + s * 340; this.z = at.z + 40; this.y = at.y + 60; this.yaw = -s * 1.57; this.speed = 60; this.state = 'come'; }
  /** Somebody rushes straight at it. */
  scare(from: P3): boolean { if (this.state !== 'circle' && this.state !== 'rob' && this.state !== 'come') return false; this.state = 'leave'; this.left = 5; this.yaw += clamp(wrapAngle(Math.atan2(this.x - from.x, this.z - from.z) - this.yaw), -0.6, 0.6); return true; }
  update(dt: number, kill: (P3 & { chunks: number }) | null, floor: (x: number, z: number) => number = bed): 'circle' | 'robbed' | null {
    let told: 'circle' | 'robbed' | null = null; if (this.state === 'off') return null; if (!kill && this.state !== 'leave') { this.state = 'leave'; this.left = 5; } let gx = this.x, gz = this.z, gy = this.y, pace = 62; this.left -= dt; let open = 0.05;
    if (this.state === 'leave') { gx = this.x + Math.sin(this.yaw) * 100; gz = this.z + Math.cos(this.yaw) * 100; gy = this.y + 6; pace = 105; if (this.left <= 0) this.state = 'off'; }
    else if (kill) {
      const d = Math.hypot(this.x - kill.x, this.z - kill.z); if (this.state === 'come') { gx = kill.x; gz = kill.z; gy = kill.y + 42; if (d < 125) { this.state = 'circle'; this.left = 4.2 * mode.warn; this.angle = Math.atan2(this.x - kill.x, this.z - kill.z); told = 'circle'; } }
      else if (this.state === 'circle') { this.angle += dt * 0.75; gx = kill.x + Math.sin(this.angle + 0.5) * 105; gz = kill.z + Math.cos(this.angle + 0.5) * 105; gy = kill.y + 34; open = 0.3 + 0.25 * Math.sin(this.left * 5); if (this.left <= 0) { this.state = 'rob'; this.left = 9; } }
      else { gx = kill.x; gz = kill.z; gy = kill.y + 12; pace = 85; open = 0.9; if (d < 58) { this.state = 'circle'; this.left = 5; this.angle = this.yaw; told = 'robbed'; } }
    }
    const want = Math.atan2(gx - this.x, gz - this.z); this.yaw += clamp(wrapAngle(want - this.yaw) * 3, -1.9, 1.9) * dt; this.speed = damp(this.speed, pace, 2, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = Math.max(floor(this.x, this.z) + 16, this.y + clamp(gy - this.y, -30, 30) * dt); this.jaw = damp(this.jaw, open, 8, dt); this.phase += dt * (1.3 + this.speed * 0.05); return told;
  }
}

/** One bite: the jaws snap shut, and need a moment before they can again. Hammering the key makes it longer. */
export class Shears { wait = 0; shut = 0; static readonly rest = 0.5; get ready(): boolean { return this.wait <= 0; } bite(): boolean { if (this.wait > 0) { this.wait = Math.min(0.9, this.wait + 0.12); return false; } this.wait = Shears.rest; this.shut = 0.22; return true; } update(dt: number): void { this.wait = Math.max(0, this.wait - dt); this.shut = Math.max(0, this.shut - dt); } }

/** The last chapter: how far the poison has to climb to cover the wall, how long it takes, how many fish it needs to catch on the way, and where the crest is behind it. */
export const FLOOD = -22, CLIMB = 62, MEALS = 14, CREST = -262;
