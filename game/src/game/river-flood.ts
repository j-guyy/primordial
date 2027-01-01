import { clamp, damp, smooth, wrapAngle } from '../core/noise.ts';
import { height, keepOut, shore, type Flat } from './coal-forest.ts';
import type { Insect, Kin } from './hollow-trees.ts';
import { mode } from './mode.ts';
import type { Plougher } from './plougher.ts';
import { Way } from './ways.ts';

/**
 * The last chapter of Arthropleura: the river comes over its bank, and driftwood has jammed the way to higher ground. It rams each jam open at its weakest place, clamps down while a wave goes
 * over it, and smaller animals follow it through the gaps. That it ever did so is made up. No graphics here. Distances are cm, times seconds.
 */
export interface Jam extends Flat { /** The way of whoever comes through it. */ yaw: number; half: number; /** Where it is weak, from its middle. */ weak: number; hits: number; open: boolean; shake: number }
export type FloodWord = 'wave' | 'hits' | 'held' | 'swept' | 'ram' | 'firm' | 'open' | 'deep' | 'drowned' | 'rise' | 'done';
export const FROM: Flat = { x: shore(-250) - 74, z: -250 }, TO: Flat = { x: 40, z: 700 }, BLOWS = [3, 4, 4, 5], /** How wide the gap in a jam gets, to each side. */ GAP = 17, THICK = 13;
/** Which way a wave comes from. */ export const PUSH = { x: 0.5, z: 0.866 };
const AT = [[0.15, -75], [0.33, -65], [0.6, 40], [0.76, -65]], EVERY = 8.5, WARNING = 2.1, LASTS = 1.5, gap = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);
/** The way from the river to higher ground, round trunks and logs, and where the jams lie across it. */
export const ROUTE: Flat[] = (() => { const w = new Way(-14), out: Flat[] = [{ ...FROM }]; let p = { ...FROM }; for (let i = 0; i < 400 && gap(p, TO) > 30; i++) { const q = w.next(p, TO), d = gap(p, q); if (d < 0.1) break; p = { x: p.x + ((q.x - p.x) / d) * Math.min(d, 20), z: p.z + ((q.z - p.z) / d) * Math.min(d, 20) }; out.push(p); } out.push({ ...TO }); return out; })();
const along = (t: number): Flat & { yaw: number } => { const i = Math.min(ROUTE.length - 5, Math.max(4, Math.round(t * (ROUTE.length - 1)))), a = ROUTE[i - 4], b = ROUTE[i + 4]; return { ...ROUTE[i], yaw: Math.atan2(b.x - a.x, b.z - a.z) }; };

/** Beside a jam: along it, and how far beyond it. */ export const across = (j: Flat & { yaw: number }, p: Flat): { side: number; past: number } => { const s = Math.sin(j.yaw), c = Math.cos(j.yaw), dx = p.x - j.x, dz = p.z - j.z; return { side: dx * c - dz * s, past: dx * s + dz * c }; };
/** A place beside a jam. */ export const place = (j: Flat & { yaw: number }, side: number, past: number): Flat => { const s = Math.sin(j.yaw), c = Math.cos(j.yaw); return { x: j.x + c * side + s * past, z: j.z - s * side + c * past }; };
/** The weak place is where there is dry ground and room to run at it, with nothing behind it, and never straight ahead. */
export const JAMS = AT.map(([t, weak]) => ({ ...along(t), half: 420, weak }));
/** How high the ground is where one runs at each jam. */
const LOW = JAMS.map((j) => [-80, -66, -50, -35, -20].reduce((n, q) => { const p = place(j, j.weak, q); return n + height(p.x, p.z) / 5; }, -1));

export class Flood {
  readonly jams: Jam[] = JAMS.map((j) => ({ ...j, hits: 0, open: false, shake: 0 })); /** How high the water stands. */ level = 1.5; /** How much it has risen since the last jam. */ private risen = 0; /** Air it has left, 0 to 1. */ air = 1; phase: 'run' | 'over' = 'run'; readonly news: FloodWord[] = []; clock = 0; /** Seconds to the next wave; while it is below 0 the wave is over it. */ timer = 7; /** Where the wave is now, from the player, on its way west. */ wave = 400; /** Jams it has got past. */ row = 0; private told = 0; /** It has room to run at the jam. */ private ready = false; private idle = 0; /** Jams close the way, but for their gaps. */ private shut = (p: Flat): boolean => this.jams.some((j) => { const q = across(j, p); return Math.abs(q.past) < THICK + 9 && Math.abs(q.side) < j.half && !(j.open && Math.abs(q.side - j.weak) < GAP); }); private way = new Way(-16, this.shut, 12); private lowest = 0; private bumped = false; private r = Math.random; /** Who has followed it through: those at its heels when it gets out. */ saved = 0; private sides = new Map<object, number>();
  begin(R: Plougher): void {
    const j = this.row ? this.jams[this.row - 1] : null, p = j ? place(j, j.weak, 46) : FROM, yaw = j ? j.yaw : along(0).yaw; for (const k of this.jams) if (!k.open) k.hits = 0; R.flooded = true; R.shut = this.shut; R.wading = 1; R.put(p.x, p.z, yaw); this.air = 1; this.timer = 7; this.wave = 400; this.level = this.start(); this.risen = 0; R.bars = (q, w) => this.bar(q, w, R); R.foe = null;
    [...R.hunters.filter((h) => !h.home && h.kind === 'dendrerpeton'), ...R.kin, ].forEach((h, i) => { const q = { x: p.x - Math.sin(yaw) * (60 + i * 22) + Math.cos(yaw) * (i % 2 ? 1 : -1) * (20 + i * 9), z: p.z - Math.cos(yaw) * (60 + i * 22) - Math.sin(yaw) * (i % 2 ? 1 : -1) * (20 + i * 9) }; keepOut(q, 4, false); h.x = q.x; h.z = q.z; h.yaw = yaw; this.sides.set(h, (i % 2 ? 1 : -1) * (14 + i * 7)); }); for (const h of R.hunters) if (h.kind === 'calligenethlon') { h.x = -700; h.z = 500; h.goal = { x: -800, z: 300 }; }
  }
  private start(): number { return LOW[Math.min(this.row, LOW.length - 1)]; }
  get next(): Jam | null { return this.jams[this.row] ?? null; }
  get progress(): number { return this.phase === 'over' ? 1 : clamp((this.row + (this.next ? (this.next.hits / BLOWS[this.row]) * 0.6 : 0.3)) / (this.jams.length + 0.6)); }
  /** Where to go now: a place with room for a run, or the weak place, or through the gap. */
  goal(R: Plougher): (Flat & { label: string }) | null { if (this.phase === 'over') return null; const j = this.next, m = R.me; if (!j) return { ...TO, label: 'Higher ground' }; const q = across(j, m); if (j.open) return { ...place(j, j.weak, q.past < -30 && Math.abs(q.side - j.weak) > 12 ? -26 : 45), label: 'Through the gap' }; return this.ready ? { ...place(j, j.weak, -9), label: 'Ram it here' } : { ...this.way.next(m, place(j, j.weak, -66)), label: 'A jam of driftwood' }; }
  /** Keeps somebody on this side of every jam that is still shut. */
  private bar(p: Flat, w: number, R: Plougher): boolean {
    for (const j of this.jams) { const q = across(j, p); if (Math.abs(q.past) > THICK + w || Math.abs(q.side) > j.half + w) continue; if (j.open && Math.abs(q.side - j.weak) < GAP + 6) { const k = clamp(q.side - j.weak, w - GAP, GAP - w); Object.assign(p, place(j, j.weak + k, q.past)); continue; } const s = q.past < 0 ? -1 : 1; Object.assign(p, place(j, q.side, s * (THICK + w))); if (R.rush > 0.25 && s < 0 && Math.cos(R.me.yaw - j.yaw) > 0.55 && !this.bumped) { this.bumped = true; R.bump(); if (!j.open && Math.abs(q.side - j.weak) < 24) { j.hits++; j.shake = 1; if (j.hits >= BLOWS[this.jams.indexOf(j)]) { j.open = true; this.news.push('open'); } else this.news.push('ram'); } else this.news.push('firm'); } return true; }
    return false;
  }
  get pushing(): boolean { return this.timer < 0; }
  /** Moves the water, the waves and whoever is in them. `die` is called if it drowns. */
  update(dt: number, R: Plougher, life: { alive: boolean; die(): void }): void {
    const m = R.me; this.clock += dt; this.bumped = false; for (const j of this.jams) j.shake = Math.max(0, j.shake - dt * 2); this.others(dt, R); if (this.phase === 'over') { this.level = damp(this.level, 12, 0.2, dt); this.wave = 900; R.wading = 1; return; } if (!life.alive) return;
    { const j = this.next, q = j && across(j, m); if (!j || j.open || !q) this.ready = false; else if (!this.ready) { this.ready = Math.hypot(q.side - j.weak, q.past + 66) < 26; this.idle = 0; } else { this.idle = q.past > -THICK - 22 && R.rush < 0.2 ? this.idle + dt : 0; if (this.idle > 0.6 || Math.abs(q.side - j.weak) > 45) this.ready = false; } }
    // It rises all the time, a little faster behind somebody who is quick, so that nobody leaves it far behind.
    const ground = height(m.x, m.z), deep = this.level - ground; if (this.told < this.row) this.risen = 0; /* It rises round the next jam, however high or low the ground is there. */ this.risen += dt * 0.085; const to = LOW[Math.min(this.row, LOW.length - 1)] + Math.min(11.5, this.risen); this.level += clamp(to - this.level, -0.8 * dt, 0.5 * dt); const tall = R.L * 0.075; if (this.told < this.row) this.told = this.row;
    R.wading = 1 - 0.38 * clamp(deep / tall); const was = this.air; this.air = clamp(this.air + (deep > tall * 1.25 ? -dt / (11 * mode.warn) : deep > tall ? -dt / 30 : dt * 0.3)); if (was >= 0.6 && this.air < 0.6) this.news.push('deep'); if (this.air <= 0) { life.die(); this.news.push('drowned'); return; }
    // Waves come from the river, every few seconds.
    const t = this.timer; this.timer -= dt; if (t > WARNING && this.timer <= WARNING) { this.wave = 260; this.news.push('wave'); } if (this.timer < WARNING) this.wave = this.timer > 0 ? 260 * (this.timer / WARNING) : this.timer * 130; else this.wave = 400; if (t > 0 && this.timer <= 0) this.news.push('hits');
    if (this.timer < 0 && this.timer > -LASTS) { if (!R.clamped) { const k = 150 * dt * Math.sin(Math.PI * clamp(-this.timer / LASTS)), p = { x: m.x - k * PUSH.x, z: m.z - k * PUSH.z }, q = { ...p }; keepOut(q, R.w, false); this.bar(q, R.w, R); const dx = q.x - m.x, dz = q.z - m.z; R.path.shift(dx, dz); m.x = q.x; m.z = q.z; m.speed *= 0.9; this.air = Math.max(0.05, this.air - dt * 0.2); this.lowest += dt; } } if (this.timer <= -LASTS) { const away = this.lowest > LASTS * 0.5, j = this.next; /* Nobody held on: the wave wedges new wood into the jam. */ if (away && j && !j.open) j.hits = Math.max(0, j.hits - 1); this.news.push(away ? 'swept' : 'held'); this.lowest = 0; this.timer = EVERY + this.r() * 2.5; }
    // Along a jam the water runs to the weak place, where it gets through, and draws along whoever strays far from there.
    for (const j of this.jams) { const q = across(j, m), off = q.side - j.weak; if (j.open || q.past > 0 || q.past < -150 || j !== this.next) continue; const k = R.pace * 1.9 * smooth(150, 250, Math.abs(off)) * dt * -Math.sign(off); if (!k) continue; const p = { x: m.x + Math.cos(j.yaw) * k, z: m.z - Math.sin(j.yaw) * k }; keepOut(p, R.w, false); R.path.shift(p.x - m.x, p.z - m.z); m.x = p.x; m.z = p.z; }
    const j = this.next; if (j && across(j, m).past > THICK + 20) { this.row++; if (this.row === this.jams.length) this.news.push('rise'); } if (!this.next && (gap(m, TO) < 60 || (m.z > 590 && ground > this.level + 2))) { this.phase = 'over'; this.saved = [...R.kin, ...R.hunters.filter((h) => h.kind === 'dendrerpeton' && !h.home)].filter((k) => gap(k, m) < 420).length; this.news.push('done'); }
  }
  /** The small ones wait before a jam until somebody opens it, and then come after. */
  private others(dt: number, R: Plougher): void {
    const m = R.me, list = [...R.kin, ...R.hunters.filter((h) => !h.home && h.kind === 'dendrerpeton')] as Kin[]; list.forEach((k, i) => { const side = this.sides.get(k) ?? 0; let goal: Flat = { x: TO.x + side * 3, z: TO.z - 30 + i * 12 }; for (const j of this.jams) { const q = across(j, k); if (q.past > THICK + 14) continue; if (!j.open) { goal = place(j, j.weak + Math.sign(side) * (34 + Math.abs(side)), -46 - (i % 3) * 13); break; } goal = Math.abs(q.side - j.weak) < 11 || q.past > -12 ? place(j, j.weak, 40) : place(j, j.weak, -22); break; }
      const far = gap(k, m), v = this.phase === 'over' ? 40 : far > 300 ? 125 : 82; R.send(k, goal, v, dt); for (const j of this.jams) { const q = across(j, k); if (Math.abs(q.past) < THICK + 3 && Math.abs(q.side) < j.half && !(j.open && Math.abs(q.side - j.weak) < GAP)) Object.assign(k, place(j, j.open && Math.abs(q.side - j.weak) < GAP + 12 ? j.weak + Math.sign(q.side - j.weak) * (GAP - 1) : q.side, q.past < 0 ? -THICK - 3 : THICK + 3)); } });
    for (const b of R.insects as Insect[]) if (!b.winged && b.gone <= 0 && height(b.x, b.z) < this.level) b.gone = 60; for (const q of R.millipedes) if (height(q.x, q.z) < this.level - 1) q.gone = 60; void wrapAngle;
  }
}
