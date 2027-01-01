import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { near, type Spot } from './basin.ts';
import type { Burrow, Node, Place } from './burrow.ts';
import type { Bed } from './leeukloof.ts';
import { lumps } from './leeukloof.ts';
import { mode } from './mode.ts';

/**
 * The last chapter of Diictodon, free of graphics: a night on which the river comes higher than ever before, with two young in the chamber. Water runs in at the door and fills the burrow from
 * its deepest end. Earth dug at the far end makes a way up to the open air, and carried to the door it keeps the water out. So every load is needed twice. Once there is a way out, the young
 * have to be carried through it one at a time. That grown ones lay in burrows with newborn young is known. That they carried them out of a flood is our guess.
 */
export const NIGHT = { /** Seconds in which an open door fills the burrow. */ fills: 64, /** Seconds in which a whole plug washes away. */ washes: 36, /** How much of a plug one full load makes. */ load: 0.66, /** How far inside the door the plug stands, in cm. */ at: 26, /** How close to it earth can be thrown onto it. */ reach: 34, /** How high the water stands over the floor of the chamber when it is full. */ deep: 17, /** How long the way up is, in cm. */ long: 124 };
export type NightWord = 'pours' | 'plugs' | 'gives' | 'rises' | 'breaks' | 'picks' | 'lays' | 'safe' | 'drowns';
export interface Young extends Spot { yaw: number; state: 'nest' | 'held' | 'out'; wet: number }

export class FloodNight {
  on = false; /** How full the chamber is: 0 to 1. */ pool = 0; /** How well the door is shut: 0 to 1. */ plug = 0; /** The end of the way up, once it is open. */ exit: { x: number; z: number; yaw: number; node: number } | null = null; /** Which way it has to go. */ way = 0; young: Young[] = []; /** How high the water stands outside. */ level = -14; /** Where the young are safe. */ dry: Spot = { x: 0, z: 0 }; time = 0; done = false; readonly news: NightWord[] = []; private den: Burrow | null = null; /** Its chamber, and how many nodes it had before. */ private from = 0; private count = 0; private kept: Node[] = []; private said = 0; private top = 0; private low = -14; private bed: Bed;
  constructor(bed: Bed) { this.bed = bed; }
  get held(): Young | null { return this.young.find((y) => y.state === 'held') ?? null; } get left(): number { return this.young.filter((y) => y.state !== 'out').length; }
  /** The height of the water in the burrow. */ get height(): number { const t = this.den!.nodes[this.from]; return this.bed(t.x, t.z) - t.deep - 0.6 + NIGHT.deep * this.pool; }
  /** How much of the way up is dug: 0 to 1. */ get up(): number { const b = this.den; return !b || b.nodes.length === this.count ? 0 : this.exit ? 1 : clamp((b.nodes[this.from].deep - b.tip.deep) / Math.max(1, b.nodes[this.from].deep - 2)); }
  /** The chamber. */ get nest(): Spot { return this.den!.nodes[this.from]; }
  begin(b: Burrow, low: number): void {
    if (b === this.den) b.nodes.splice(0, 1e9, ...this.kept); this.kept = b.nodes.map((n) => ({ ...n })); this.den = b; this.count = b.nodes.length; b.rev++; this.on = true; this.done = false; this.news.length = 0; this.pool = 0.02; this.plug = 0; this.exit = null; this.time = 0; this.said = 0; this.from = b.nest; const t = b.nodes[this.from], D = b.door; let best = -1e9;
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, at = (d: number): Spot => ({ x: t.x + Math.sin(a) * d, z: t.z + Math.cos(a) * d }); let free = 99; for (let d = t.r + 8; d < NIGHT.long + 14; d += 8) { const q = at(d); for (const n of b.nodes) if (near(n, t) > 34) free = Math.min(free, near(n, q) - 34); for (const l of lumps(q.x, q.z, 22)) free = Math.min(free, near(l, q) - l.r - 13); } const q = at(NIGHT.long + 20), s = this.bed(q.x, q.z) + Math.min(0, free) * 3; if (s > best) { best = s; this.way = a; } }
    const e = { x: t.x + Math.sin(this.way) * NIGHT.long, z: t.z + Math.cos(this.way) * NIGHT.long }; let high = -1e9; for (let i = 0; i < 40; i++) { const a = i * 2.4, d = 100 + i * 1.6, q = { x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d }, h = this.bed(q.x, q.z) - d * 0.03; if (h > high && near(q, D) > 60) { high = h; this.dry = q; } } this.top = Math.min(this.bed(D.x, D.z), this.bed(e.x, e.z), high) - 2.2; this.low = low; this.level = this.top - 16;
    this.young = [-1, 1].map((s) => ({ x: t.x - Math.sin(this.way) * 6 + Math.cos(this.way) * s * 7, z: t.z - Math.cos(this.way) * 6 - Math.sin(this.way) * s * 7, yaw: s * 1.1, state: 'nest', wet: 0 }));
  }
  end(): void { this.on = false; this.level = this.low; }
  /** Years later: the burrow is dug clean again, and the way up has closed. */
  mend(b: Burrow): void { if (b === this.den && this.kept.length) b.nodes.splice(0, 1e9, ...this.kept.map((n) => ({ ...n }))); this.exit = null; b.rev++; this.end(); }
  /** Earth thrown against the door. */
  stop(load: number): void { this.plug = Math.min(1, this.plug + load * NIGHT.load); this.said = 0; this.news.push('plugs'); }
  /** Whether digging at this place, this way, carries the way up on. */
  rises(face: Spot, yaw: number): boolean { const q = this.start; return !this.exit && near(q, face) < q.r + 16 && Math.abs(wrapAngle(yaw - this.way)) < 0.95; }
  /** Where the way up is dug on: from the chamber at first and then always from its end, so that it never forks. */
  get start(): Place { const b = this.den!, i = b.nodes.length > this.count ? b.nodes.length - 1 : this.from, n = b.nodes[i]; return { i, t: 1, x: n.x, z: n.z, run: n.run, deep: n.deep, r: n.r, off: 0, yaw: this.way }; }
  /** To be called when the tunnel has grown. Says whether it has come out. */
  came(): boolean { const b = this.den!, t = b.tip; if (this.exit || b.nodes.length === this.count || t.deep > 3) return false; const p = b.nodes[t.from]; this.exit = { x: t.x, z: t.z, yaw: Math.atan2(t.x - p.x, t.z - p.z), node: b.nodes.length - 1 }; b.rev++; this.news.push('breaks'); return true; }
  /** How steep the way up has to be from here. */ get rise(): number { const b = this.den!; return b.nodes[this.from].deep / (NIGHT.long - 16); }
  /** What the player would pick up or lay down now. */
  grip(mouth: Spot, inside: boolean): Young | 'lay' | null { if (this.held) return !inside && !!this.exit && near(mouth, this.exit) > 85 ? 'lay' : null; return this.exit && inside ? (this.young.filter((y) => y.state === 'nest' && near(y, mouth) < 22)[0] ?? null) : null; }
  act(mouth: Spot, yaw: number, inside: boolean): boolean {
    const g = this.grip(mouth, inside); if (!g) return false; if (g === 'lay') { const y = this.held!; Object.assign(y, { state: 'out', x: mouth.x, z: mouth.z, yaw }); this.news.push('lays'); if (!this.left) { this.done = true; this.news.push('safe'); } return true; } g.state = 'held'; this.news.push('picks'); return true;
  }
  /** True when the burrow is full of water. */
  update(dt: number, calm = false): boolean {
    if (!this.on) return false; this.time += dt; this.level = damp(this.level, this.done ? this.top - 3 : this.top, 0.09, dt); if (this.done || calm) return false; if (this.time > 3 && this.said === 0 && this.plug <= 0) { this.said = 1; this.news.push('pours'); }
    const was = this.plug; this.plug = Math.max(0, this.plug - (dt / NIGHT.washes) * (this.exit ? 2.2 : 1) * mode.air); if (was > 0.34 && this.plug <= 0.34) this.news.push('gives'); const half = this.pool < 0.55; this.pool = clamp(this.pool + ((this.plug > 0.34 ? -0.006 : 1 - this.plug * 1.6) * mode.air * dt) / (this.plug > 0.34 ? 1 : NIGHT.fills)); if (half && this.pool >= 0.55) this.news.push('rises'); if (this.pool >= 1) { this.news.push('drowns'); return true; } return false;
  }
}
