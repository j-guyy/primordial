import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Bay, Build, Thicket } from './bay.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The wall of the Gogo reef as rules, with nothing drawn. One unit is a centimetre. Water without oxygen, poisoned by sulphur, lay in the basin in front of the reef, and fossils in it say that it reached up into the
 * light. That it rose and fell along the wall within a minute, drove animals ahead of it and left others dazed is our guess, and so is every number here that is not a body length.
 */
export const WALL = 760;
/** No length of a whole one was found. A near relative, Materpiscis, was about 28 cm long, so this one is made to grow to the same. */
export const FULL = 28;
/** The unborn young of its near relative were about a quarter as long as their mother, so a life starts at that size. The last three are all full grown: she looks for a mate, carries her young, and gives birth. */
export const AUSTRO_STAGES: Stage[] = [{ name: 'Newborn', length: 7, food: 12 }, { name: 'Half grown', length: 14, food: 24 }, { name: 'Nearly grown', length: 20, food: 18 }, { name: 'Grown', length: 28, food: 3 }, { name: 'Carrying young', length: 28, food: 24 }, { name: 'Giving birth', length: 28, food: 3 }, { name: 'Mother', length: 28, food: 0 }];
export const WED = 3, HEAVY = 4, LABOR = 5;

type P2 = { x: number; z: number }; type P3 = P2 & { y: number };
const TOP = -190, RUN = 550, DROP = 380, LEDGES = 5;
/** Where a place lies between the rim of the reef, 0, and the foot of the wall, 1. */
const down = (x: number, z: number): number => (z - TOP - 42 * Math.sin(x / 118 + 0.6) - 20 * Math.sin(x / 49) - (fbm(x / 80 + 40, z / 80 + 40, 2, 9) - 0.5) * 60) / RUN;
/** The wall: a flat top, a slope of about 35 degrees in ledges, and mud at its foot. Deeper is smaller, and the rim lies at about 0. */
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000, t = down(x, z), c = clamp(t), q = (c + 0.05 * Math.sin(x / 90)) * LEDGES, f = Math.floor(q), step = clamp((f + smooth(0.25, 0.95, q - f)) / LEDGES), wall = smooth(-0.08, 0.05, t) * smooth(1.1, 0.95, t);
  return -DROP * lerp(c, step, 0.42 * wall) - smooth(0, -0.5, t) * 16 - Math.max(0, t - 1) * 70 + (fbm(X / 58, Z / 58, 2, 13) - 0.5) * lerp(8, 22, wall) + (fbm(X / 13, Z / 13, 2, 23) - 0.5) * lerp(1.8, 5.5, wall) + (fbm(X / 3.6, Z / 3.6, 2, 33) - 0.5) * lerp(0.35, 1.3, wall);
}
/** The place on the wall at this height, straight up or down from x. */
export function ledge(x: number, y: number): number { let a = TOP - 70, b = a; while (b < TOP + RUN + 130 && bed(x, b) > y) { a = b; b += 12; } for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (bed(x, m) > y) a = m; else b = m; } return (a + b) / 2; }

export type Told = 'warn' | 'rise' | 'high' | 'fall' | 'low' | null;
/** How deep the poison lies, and how high it comes. The holes of the hunters start just above its highest mark. */
export const LOW = -345, HIGH = -112, DENS: [number, number] = [-99, -62];
/** The poison along the wall. It lies deep, gives a warning, climbs, stands high for a moment, and drains. */
export class Tide {
  level = LOW; phase: 'low' | 'warn' | 'rise' | 'high' | 'fall' = 'low'; left = 5; long = 5; /** How fast its edge moves, in cm/s; up is above 0. */ speed = 0; peak = HIGH; private from = LOW; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  begin(phase: Tide['phase'], seconds: number): void { this.phase = phase; this.left = this.long = seconds; this.from = this.level; }
  /** How far below the edge a point is; above 0 it is in the poison. */
  under(p: { y: number }): number { return this.level - p.y; }
  update(dt: number): Told {
    this.left -= dt; const was = this.level, u = smooth(0, 1, 1 - clamp(this.left / this.long)), told = (p: Tide['phase'], s: number): Told => { this.begin(p, s); return p; };
    if (this.phase === 'rise') this.level = lerp(this.from, this.peak, u); else if (this.phase === 'fall') this.level = lerp(this.from, LOW, u); else this.level += (this.phase === 'high' ? 1.2 : 0.6) * Math.sin(this.left * 0.9) * dt;
    this.speed = dt > 0 ? (this.level - was) / dt : 0; if (this.left > 0) return null;
    switch (this.phase) { case 'low': return told('warn', 4 * mode.warn); case 'warn': this.peak = HIGH - this.rand() * 34; return told('rise', 32 + this.rand() * 6); case 'rise': return told('high', 9); case 'high': return told('fall', 33); default: return told('low', 7 + this.rand() * 4); }
  }
}

/** The breath held in the poison. */
export class Breath {
  /** Seconds that a full breath lasts at an easy pace, and that it takes to come back. */ static readonly lasts = 10; static readonly back = 3.2; left = 1;
  /** Returns true at the moment it runs out. */
  update(dt: number, inside: boolean, dash: boolean): boolean { const was = this.left; this.left = clamp(this.left + (inside ? (-dt / Breath.lasts) * (dash ? 1.35 : 1) * mode.air : dt / Breath.back)); return was > 0 && this.left <= 0; }
}

export interface Mite extends P3 { ox: number; oy: number; oz: number; gone: number; seed: number }
export interface Cloud extends P3 { list: Mite[]; way: number; wide: number; seed: number; scare: number }
/**
 * Seed shrimps that rise at dusk in clouds. They keep just above the edge of the poison: packed tight against it while it climbs, and loose while it drains. They scatter from whoever swims among them.
 */
export class Clouds {
  readonly list: Cloud[] = []; private rand: () => number;
  constructor(count = 4, many = 34, rand: () => number = Math.random) { this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ x: 0, y: 0, z: 0, way: i % 2 ? 1 : -1, wide: 1, seed: i * 2.1, scare: 0, list: Array.from({ length: many }, () => { const a = rand() * 6.283, u = rand() * 2 - 1, r = Math.cbrt(rand()), q = Math.sqrt(1 - u * u); return { x: 0, y: 0, z: 0, ox: Math.cos(a) * q * r * 1.5, oy: u * r * 0.62, oz: Math.sin(a) * q * r, gone: 0, seed: rand() * 9 }; }) }); }
  /** Where a cloud wants to be at this x: a little off the wall, a hand above the edge. */
  private home(c: Cloud, tide: Tide, t: number): P3 { const y = Math.min(-26, tide.level + 15 + 4 * Math.sin(t * 0.4 + c.seed)), z = ledge(c.x, y - 13); return { x: c.x, y, z: z + 3 }; }
  gather(me: P2, tide: Tide): void { this.list.forEach((c, i) => { c.x = clamp(me.x + (i - (this.list.length - 1) / 2) * 120, -WALL * 0.6, WALL * 0.6); Object.assign(c, this.home(c, tide, 0)); for (const m of c.list) { m.gone = 0; m.x = c.x + m.ox * 20; m.y = c.y + m.oy * 20; m.z = c.z + m.oz * 20; } }); }
  /** `me` frightens them. `far` is how far along the wall they may be left behind before they turn up ahead. */
  update(dt: number, t: number, tide: Tide, me: P3 & { r: number }, far = 300): void {
    for (const c of this.list) {
      c.scare = Math.max(0, c.scare - dt); const d = Math.hypot(me.x - c.x, me.y - c.y, me.z - c.z); if (d < 26) { if (c.scare <= 0) c.way = Math.sign(c.x - me.x) || 1; c.scare = 1.2; }
      c.x += c.way * (c.scare > 0 ? 15 : 3.4) * dt; if (Math.abs(c.x) > WALL * 0.66) c.way = -Math.sign(c.x); const lost = Math.abs(c.x - me.x) > far; if (lost) { c.x = clamp(me.x + Math.sign(me.x - c.x) * far * 0.85, -WALL * 0.65, WALL * 0.65); for (const m of c.list) m.gone = Math.min(m.gone, 0); }
      const h = this.home(c, tide, t); c.y = lost ? h.y : damp(c.y, h.y, 1.6, dt); c.z = lost ? h.z : damp(c.z, h.z, 1.4, dt); c.wide = damp(c.wide, tide.phase === 'rise' || tide.phase === 'high' ? 15 : 27, 0.5, dt);
      for (const m of c.list) {
        if (m.gone > 0) { m.gone -= dt; if (m.gone > 0) continue; m.x = c.x; m.y = c.y; m.z = c.z; }
        const w = t * 1.3 + m.seed * 5, gx = c.x + m.ox * c.wide + 3 * Math.sin(w), gy = Math.max(tide.level + 4, c.y + m.oy * c.wide + 2.4 * Math.sin(w * 1.31 + 1)), gz = c.z + m.oz * c.wide + 3 * Math.cos(w * 0.83), k = lost ? 1 : 1 - Math.exp(-2.2 * dt); m.x += (gx - m.x) * k; m.y += (gy - m.y) * k; m.z += (gz - m.z) * k;
        const dx = m.x - me.x, dy = m.y - me.y, dz = m.z - me.z, e = Math.hypot(dx, dy, dz) + 0.01; if (e < me.r) { const v = 21 * (1 - e / me.r) * dt / e; m.x += dx * v; m.y += dy * v; m.z += dz * v; }
      }
    }
  }
  /** Eats all that are within reach of a mouth, and says how many. They are back after a while. */
  snap(m: P3, reach: number): number { let n = 0; for (const c of this.list) { if (Math.hypot(c.x - m.x, c.z - m.z) > 75) continue; for (const o of c.list) if (o.gone <= 0 && Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) < reach) { o.gone = 22 + this.rand() * 14; n++; } } return n; }
  /** The closest cloud with a good number left in it. */
  nearest(p: P3): Cloud | null { let best: Cloud | null = null, d = 1e9; for (const c of this.list) { const k = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (k < d && c.list.filter((m) => m.gone <= 0).length > 7) { d = k; best = c; } } return best; }
}

export type Kind = 'goniatite' | 'snail' | 'lampshell' | 'great';
/** How long each is, how many bites open it, and how many meals are in it. `great` is a goniatite too thick for any jaws but those of a grown fish. */
export const SHELLS: Record<Kind, { size: number; bites: number; worth: number }> = { great: { size: 8.6, bites: 6, worth: 8 }, lampshell: { size: 3.6, bites: 2, worth: 2 }, snail: { size: 3.4, bites: 3, worth: 3 }, goniatite: { size: 5.4, bites: 4, worth: 4 } };
export interface Shell extends P3 { kind: Kind; yaw: number; roll: number; state: 'well' | 'dazed' | 'held' | 'gone'; /** Seconds until it comes to, or until another one turns up. */ left: number; vx: number; vz: number; jet: number; high: number; seed: number }
export const DAZED = 15;
export const jets = (k: Kind): boolean => k === 'goniatite' || k === 'great';
/**
 * What can be cracked. In clean water a snail clamps itself to the rock and a goniatite jets away. Once the poison has been over them they lie dazed for a while, and anybody can pick them up.
 */
export class Shells {
  readonly list: Shell[]; private rand: () => number;
  constructor(count = 34, rand: () => number = Math.random) { this.rand = rand; const kinds: Kind[] = ['snail', 'goniatite', 'lampshell', 'great', 'goniatite']; this.list = Array.from({ length: count }, (_, i) => ({ kind: kinds[i % 5], x: 0, y: 0, z: 0, yaw: rand() * 6.283, roll: 0, state: 'gone' as const, left: 0, vx: 0, vz: 0, jet: 0, high: 6 + rand() * 10, seed: rand() * 9 })); }
  private put(s: Shell, x: number, tide: Tide): void { const deep = lerp(LOW + 15, HIGH + 30, this.rand()); s.x = clamp(x, -WALL * 0.7, WALL * 0.7); s.z = ledge(s.x, deep); s.y = bed(s.x, s.z) + (jets(s.kind) ? s.high : SHELLS[s.kind].size * 0.3); s.state = tide.under(s) > 0 ? 'dazed' : 'well'; s.left = DAZED; s.vx = s.vz = s.jet = 0; s.roll = 0; }
  gather(me: P2, tide: Tide): void { for (const s of this.list) this.put(s, me.x + (this.rand() - 0.5) * 520, tide); }
  update(dt: number, t: number, tide: Tide, floor: (x: number, z: number) => number, me: P3 & { r: number }, far = 300): void {
    for (const s of this.list) {
      if (s.state === 'held') continue; if (s.state === 'gone') { if ((s.left -= dt) <= 0) this.put(s, me.x + (this.rand() < 0.5 ? -1 : 1) * far * (0.6 + this.rand() * 0.4), tide); continue; }
      if (Math.abs(s.x - me.x) > far * 1.12) { this.put(s, me.x + Math.sign(me.x - s.x) * far * (0.75 + 0.3 * this.rand()), tide); continue; }
      const g = floor(s.x, s.z) + SHELLS[s.kind].size * 0.3, wet = tide.under(s) > 0; if (wet) { s.state = 'dazed'; s.left = DAZED; }
      if (s.state === 'dazed') { s.y = s.y > g ? Math.max(g, s.y - 16 * dt) : g; s.roll = damp(s.roll, 1, 2, dt); s.vx *= Math.exp(-3 * dt); s.vz *= Math.exp(-3 * dt); if (!wet && (s.left -= dt) <= 0) s.state = 'well'; }
      else {
        s.roll = damp(s.roll, 0, 2, dt); if (!jets(s.kind)) { s.y = g; s.yaw += 0.03 * Math.sin(t * 0.3 + s.seed) * dt; continue; }
        const dx = s.x - me.x, dz = s.z - me.z, d = Math.hypot(dx, s.y - me.y, dz); s.jet = Math.max(0, s.jet - dt); if (d < me.r + 16 && s.jet <= 0) { s.jet = 1.1; const q = Math.hypot(dx, dz) + 0.1; s.vx = (dx / q) * 78; s.vz = (dz / q) * 50 - 14; s.yaw = Math.atan2(-s.vx, -s.vz); }
        const k = Math.exp(-1.7 * dt); s.vx = s.vx * k + Math.sin(t * 0.21 + s.seed * 3) * 2.4 * dt; s.vz *= k; s.y = damp(s.y, g + s.high + 2 * Math.sin(t * 0.7 + s.seed), 1.5, dt);
      }
      s.x += s.vx * dt; s.z += s.vz * dt;
    }
  }
  /** The closest one within reach of a mouth. */
  near(p: P3, reach: number, ok: (s: Shell) => boolean = () => true): Shell | null { let best: Shell | null = null, d = reach; for (const s of this.list) { if (s.state === 'gone' || s.state === 'held' || !ok(s)) continue; const k = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); if (k < d) { d = k; best = s; } } return best; }
}

/**
 * Cracking a shell with tooth plates. Each bite needs a moment to set. Whoever bites again too soon slips and has to set anew, so hammering the key takes longer than biting in rhythm.
 */
export class Crack {
  shell: Shell | null = null; bites = 0; /** Seconds until the plates are set again. */ set = 0; /** Meals that are left in it. */ worth = 0; static readonly rest = 0.62;
  take(s: Shell): void { this.shell = s; s.state = 'held'; this.bites = 0; this.set = 0.35; this.worth = SHELLS[s.kind].worth; }
  /** Lets go of it. It is dazed where it lands. */
  drop(gone = 0): Shell | null { const s = this.shell; this.shell = null; if (s) { s.state = gone ? 'gone' : 'dazed'; s.left = gone || DAZED; s.vx = s.vz = 0; } return s; }
  get need(): number { return this.shell ? SHELLS[this.shell.kind].bites : 1; }
  update(dt: number): void { this.set = Math.max(0, this.set - dt); }
  bite(): 'slip' | 'crack' | 'open' | null { if (!this.shell) return null; if (this.set > 0) { this.set = Math.min(Crack.rest, this.set + 0.1); return 'slip'; } this.bites++; this.set = Crack.rest; return this.bites >= this.need ? 'open' : 'crack'; }
}

/** Mcnamaraspis, the hunter in the open water. About 50 cm is as long as it is said to have got. */
export const MCNAMARA: Build = { length: 46, cruise: 24, stalk: 40, charge: 118, sight: 190, reach: 4, wind: 0.8, tries: 2, high: [14, 40], lurks: [2.5, 4.5] };

/** Kimberleyichthys, whose fang and long jaw were fit to break into armour. No length was found; this one is a guess. It comes slower, reaches deeper into a thicket and does not give up as soon. */
export const KIMBER: Build = { length: 66, cruise: 22, stalk: 38, charge: 128, sight: 230, reach: 13, wind: 0.95, tries: 3, high: [18, 46], lurks: [4, 7] };

/** Eastmanosteus: teeth like shears, a body compared to a reef shark's, and a length of about 1.5 m for the largest. This one is not full grown. */
export const EAST: Build = { length: 108, cruise: 30, stalk: 46, charge: 150, sight: 250, reach: 4, wind: 0.9, tries: 2, high: [26, 60], lurks: [2, 4] };

export interface Den extends P3 { /** Which way its mouth looks: down the wall. */ yaw: number }
export type Lurk = 'wait' | 'gape' | 'strike' | 'back' | 'eat' | 'sulk';
/** How long it holds its mouth open before it strikes, and how far it comes out of its hole, in cm. */
export const GAPE = 0.85, OUT = 62;
/**
 * Onychodus in its hole. It waits with only its snout outside. Whoever stops or passes right in front sees its jaws open, and has a moment to get away. It strikes once in a straight line and draws back.
 * That it lay in wait in holes is an idea from its long body and small fins.
 */
export class Lurker {
  mood: Lurk = 'wait'; timer = 0; /** How far out it is, 0 to 1, and how wide its mouth is open. */ out = 0; jaw = 0; aim = 0; pitch = 0; mine = false; /** Nobody sits in it, or somebody else moves it. */ idle = false; readonly den: Den; /** 1 for a grown one; a young one sits among the stems of a thicket. */ readonly size: number; private rand: () => number;
  constructor(den: Den, rand: () => number = Math.random, size = 1) { this.den = den; this.size = size; this.rand = rand; this.aim = den.yaw; this.timer = rand() * 3; }
  get length(): number { return 60 * this.size; } /** How high over the ground its hole is. */ get lip(): number { return 6 * Math.max(0.6, this.size); }
  get mouth(): P3 { const d = (4 + this.out * OUT) * this.size, c = Math.cos(this.pitch); return { x: this.den.x + Math.sin(this.aim) * d * c, y: this.den.y + this.lip + Math.sin(this.pitch) * d, z: this.den.z + Math.cos(this.aim) * d * c }; }
  /** Whether a point is where it can strike. */
  within(p: P3, share = 1): boolean { const dx = p.x - this.den.x, dy = p.y - this.den.y - this.lip, dz = p.z - this.den.z, d = Math.hypot(dx, dy, dz); return d < (OUT + 6) * this.size * share && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.den.yaw)) < 1.15 && Math.abs(dy) < d * 0.85 + 4; }
  /** `me` is the player if it may be hunted, `other` somebody else in front of the hole. */
  update(dt: number, me: (P3 & { length: number }) | null, other: (P3 & { length: number }) | null): 'gape' | 'bite' | 'caught' | 'miss' | null {
    this.timer -= dt; let out = 0.02, jaw = 0.06, firm = 3, told: ReturnType<Lurker['update']> = null; const t = this.mine ? me : other;
    switch (this.mood) {
      case 'wait': out = 0.1; if (this.timer > 0) break; if (me && this.within(me, 0.88 * mode.sight)) { this.mine = true; this.mood = 'gape'; this.timer = GAPE * mode.warn; told = 'gape'; } else if (other && this.within(other, 0.8)) { this.mine = false; this.mood = 'gape'; this.timer = 0.5; } break;
      case 'gape': out = 0.14; jaw = 1; firm = 6; if (t) { const m = this.den, dx = t.x - m.x, dz = t.z - m.z; this.aim += clamp(wrapAngle(Math.atan2(dx, dz) - this.aim), -3 * dt, 3 * dt); this.pitch = damp(this.pitch, clamp(Math.atan2(t.y - m.y - this.lip, Math.hypot(dx, dz)), -0.9, 0.9), 6, dt); } if (this.timer <= 0) { this.mood = t && this.within(t, 1.15) ? 'strike' : 'back'; this.timer = this.mood === 'strike' ? 0.32 : 0.8; if (this.mood === 'back' && this.mine) told = 'miss'; } break;
      case 'strike': {
        out = 1.08; jaw = 1; firm = 13; const m = this.mouth, hit = (p: P3 & { length: number }) => Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z) < 7 * this.size + p.length * 0.3; if (t && hit(t)) { told = this.mine ? 'bite' : 'caught'; this.mood = this.mine ? 'back' : 'eat'; this.timer = this.mine ? 1 : 5; break; }
        if (this.timer <= 0) { told = this.mine ? 'miss' : null; this.mood = 'back'; this.timer = 1.1; } break;
      }
      case 'back': jaw = 0.3; firm = 3.5; if (this.timer <= 0) { this.mood = 'sulk'; this.timer = (this.mine ? 9 * mode.peace : 6) + this.rand() * 4; } break;
      case 'eat': out = 0.12; jaw = 0.4 + 0.4 * Math.sin(this.timer * 7); if (this.timer <= 0) { this.mood = 'sulk'; this.timer = 40 + this.rand() * 25; } break;
      case 'sulk': out = 0.03; if (this.timer <= 0) { this.mood = 'wait'; this.timer = 0; } break;
    }
    if (this.mood !== 'gape' && this.mood !== 'strike') { this.aim += wrapAngle(this.den.yaw - this.aim) * (1 - Math.exp(-2 * dt)); this.pitch = damp(this.pitch, 0, 2, dt); } this.out = damp(this.out, out, firm, dt); this.jaw = damp(this.jaw, jaw, 9, dt); return told;
  }
}

/** A colony of a reef builder. `form` names its shape in `world/gogo-reef.ts`, and `thicket` the hiding place it belongs to, or -1. */
export interface Builder { x: number; z: number; r: number; h: number; form: string; yaw: number; tone: number; thicket: number }
export interface Wall { colonies: Builder[]; thickets: Thicket[]; dens: Den[]; /** Small holes at the foot of the stems, for young ones. */ nooks: Den[]; /** The same in the open thickets high up. */ cracks: Den[]; bay: Bay }
/** Where a life begins: a third of the way down, beside a thicket. */
export const START = { x: 0, z: ledge(0, -205) };
/** Sets out the reef: domes and tables on the rim, columns and crusts down the wall, twigs and leaves in the quiet water behind it, and thickets to hide in. */
export function layOut(seed = 380): Wall {
  const r = rng(seed), colonies: Builder[] = [], thickets: Thicket[] = [], dens: Den[] = [], nooks: Den[] = [], cracks: Den[] = [], free = (x: number, z: number, q: number, gap: number) => colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + q + gap), clear = (x: number, z: number, q: number) => Math.hypot(x - START.x, z - START.z) > q + 24 && thickets.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + q + 6) && dens.every((d) => Math.hypot(d.x - x, d.z - z - 26) > q + 34);
  // Holes just above the highest mark of the poison, one every few body lengths.
  for (let i = 0; i < 7; i++) { const x = -470 + i * 157 + (r() - 0.5) * 50, z = ledge(x, lerp(...DENS, r())), e = 9, dx = bed(x + e, z) - bed(x - e, z), dz = bed(x, z + e) - bed(x, z - e); dens.push({ x, y: bed(x, z), z, yaw: Math.atan2(-dx, -dz) }); }
  // Open thickets of tall stems high on the wall, out of reach of the poison and wide enough for a grown fish.
  const wide = (x: number, y: number) => { const z = ledge(x, y), R = 48 + r() * 5; if (dens.some((d) => Math.hypot(d.x - x, d.z - z) < R + 24)) return; const n = thickets.length; thickets.push({ x, z, r: R, top: 40, ways: 'wide' }); for (let i = 0; i < 420; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (R - 6), q = 5.4 + r() * 1.8, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (d > 17 && free(X, Z, q, 9.5)) colonies.push({ x: X, z: Z, r: q, h: q * (5.4 + r() * 1.6), form: 'thicket', yaw: r() * 6.283, tone: r(), thicket: n }); } };
  const thick = (x: number, y: number) => { const z = ledge(x, y), R = 29 + r() * 9; if (thickets.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + R + 30) || !clear(x, z, R)) return; const n = thickets.length; thickets.push({ x, z, r: R, top: 25, ways: 'middling' }); for (let i = 0; i < 320; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (R - 4), q = 4 + r() * 1.8, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (free(X, Z, q, 4)) colonies.push({ x: X, z: Z, r: q, h: q * (4.4 + r() * 1.5), form: 'thicket', yaw: r() * 6.283, tone: r(), thicket: n }); } };
  thick(58, -190); thick(-70, -240); for (let i = 0; i < 260 && thickets.length < 24; i++) thick((r() - 0.5) * WALL * 1.4, lerp(-325, -62, r()));
  for (const d of [...dens.slice(0, -1)].map((e, i) => (e.x + dens[i + 1].x) / 2)) wide(d, -44 - r() * 12);
  // In every other thicket, and in all the open ones, a small hole at the foot of a stem, looking down the wall.
  thickets.forEach((t, i) => { const wide = t.ways === 'wide'; if (!wide && i % 2) return; for (let k = 0; k < 30; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * t.r * 0.6, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, e = 5; if (!free(x, z, 1.2, 0.4) || !free(x, z + 9, 1, 0.2)) continue; (wide ? cracks : nooks).push({ x, y: bed(x, z), z, yaw: Math.atan2(-(bed(x + e, z) - bed(x - e, z)), -(bed(x, z + e) - bed(x, z - e))) }); return; } });
  const put = (x: number, z: number, form: string, q: number, tall: number) => { if (Math.hypot(x, z) > WALL || !clear(x, z, q) || !free(x, z, q, form === 'twigs' ? 1 : 2.5)) return; colonies.push({ x, z, r: q, h: q * tall, form, yaw: r() * 6.283, tone: r(), thicket: -1 }); };
  // Corals grow in clumps: most of the smaller ones stand close round a bigger one of their own kind and colour, and other spots stay bare.
  const young = (from: number): void => { const p = colonies[from + Math.floor(r() * (colonies.length - from))]; if (!p || p.thicket >= 0) return; const q = Math.max(4.5, p.r * (0.38 + r() * 0.4)), a = r() * 6.283, d = p.r + q + 0.4 + r() ** 2 * p.r * 0.7, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (Math.hypot(x, z) > WALL || !clear(x, z, q) || !free(x, z, q, 0.3)) return; colonies.push({ x, z, r: q, h: q * (p.h / p.r) * (0.85 + r() * 0.3), form: p.form, yaw: r() * 6.283, tone: clamp(p.tone + (r() - 0.5) * 0.1), thicket: -1 }); }, first = colonies.length;
  for (let i = 0; i < 12000 && colonies.length < 1700; i++) {
    if (i > 420 && r() < 0.78) { young(first); continue; }
    const x = (r() - 0.5) * WALL * 1.9, z = TOP - 180 + r() * (RUN + 230), t = down(x, z), k = r(), big = i < 420 ? 1.5 : i < 2500 ? 1.1 : 0.8, s = r() ** 1.5;
    if (t < -0.06) { if (k < 0.5) put(x, z, 'twigs', 8 + s * 9, 0.9); else if (k < 0.68) put(x, z, 'leaves', (15 + s * 16) * big, 0.8); else if (k < 0.84) put(x, z, 'honeycomb', 6 + s * 10, 0.8); else put(x, z, 'dome', 8 + s * 12, 0.7); }
    else if (t < 0.2) { if (k < 0.36) put(x, z, 'dome', (9 + s * 17) * big, 0.75); else if (k < 0.62) put(x, z, 'table', (12 + s * 17) * big, 0.7); else if (k < 0.84) put(x, z, 'crust', (9 + s * 12) * big, 0.62); else put(x, z, 'columns', 7 + s * 8, 1.5); }
    else if (t < 0.92) { if (k < 0.3) put(x, z, 'columns', (6.5 + s * 9) * big, 1.6); else if (k < 0.55) put(x, z, 'crust', (8 + s * 13) * big, 0.6); else if (k < 0.75) put(x, z, 'glove', 6 + s * 9, 1.3); else if (k < 0.9) put(x, z, 'table', (10 + s * 12) * big, 0.75); else put(x, z, 'dome', 7 + s * 10, 0.7); }
    else if (k < 0.12) put(x, z, k < 0.06 ? 'crust' : 'dome', 5 + s * 8, 0.55);
  }
  // The flat behind the rim is the most crowded place of all: great whorls of leaves, heads as wide as a grown fish is long, and beds of twigs between them.
  const second = colonies.length;
  for (let i = 0, most = colonies.length + 420; i < 9000 && colonies.length < most; i++) {
    if (i > 900 && r() < 0.7) { young(second); continue; }
    const x = (r() - 0.5) * WALL * 1.9, z = TOP - 260 + r() * 330, t = down(x, z), k = r(), s = r() ** 1.4, big = i < 900 ? 1.7 : i < 3000 ? 1.15 : 0.75; if (t > 0.12) continue;
    if (k < 0.3) put(x, z, 'leaves', (14 + s * 13) * big, 0.85); else if (k < 0.5) put(x, z, 'dome', (9 + s * 12) * big, 0.8); else if (k < 0.66) put(x, z, 'honeycomb', (7 + s * 9) * big, 0.85); else if (k < 0.78) put(x, z, 'table', (10 + s * 11) * big, 0.8); else put(x, z, 'twigs', 8 + s * 9, 0.95);
  }
  return { colonies, thickets, dens, nooks, cracks, bay: { thickets, colonies: colonies as unknown as Bay['colonies'] } };
}
