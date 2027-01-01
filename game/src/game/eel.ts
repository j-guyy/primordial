import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Thicket } from './bay.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';
import { bed, GULCH, LOW, type Sponge } from './rafts.ts';

/**
 * Thrinacodus as rules, with nothing drawn: a body that follows its own head, stems to wind it round, shrimps that slip round a stem away from a mouth, fish that come
 * near whatever keeps still, and dives into bad water. Lengths are cm, times seconds. Known: the long, thin body, about 1 m, and shrimp-like animals, Harpagofututor and
 * Falcatus in its gut. That it lived among the sponges, wound itself round them and dived for stunned fish is our guess, and so is every number here but the grown length.
 */
export const THRINA_FULL = 100, /** The size of the last chapter. */ DIVER = 3;
export const THRINACODUS_STAGES: Stage[] = [{ name: 'Pup', length: 20, food: 7 }, { name: 'Half grown', length: 42, food: 6 }, { name: 'Nearly grown', length: 70, food: 5 }, { name: 'Full grown', length: THRINA_FULL, food: 4 }, { name: 'Full to the brim', length: THRINA_FULL, food: 0 }];
type P = { x: number; y: number; z: number };
const gap = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The way the head has come, which the rest of the body follows to the inch. The head can shoot out from it and be pulled back. */
export class Trail {
  private path: P[] = []; /** How far the head has shot out, and which way. */ out = 0; way: P = { x: 0, y: 0, z: 1 };
  /** Stretched out straight behind the head. */
  place(h: P, yaw: number, length: number): void { this.out = 0; this.path = [{ ...h }]; for (let i = 1; i <= 8; i++) { const d = (i / 8) * length * 1.3; this.path.push({ x: h.x - Math.sin(yaw) * d, y: h.y, z: h.z - Math.cos(yaw) * d }); } }
  get head(): P { return this.path[0]; }
  follow(h: P, length: number): void {
    const q = this.path, step = length / 50; if (gap(h, q[1]) > step) q.unshift({ ...h }); else q[0] = { ...h };
    let all = 0; for (let i = 1; i < q.length; i++) { all += gap(q[i], q[i - 1]); if (all > length * 1.4) { q.length = i + 1; break; } }
  }
  /** `n` points from the snout to the tip of the tail, evenly spaced and with the corners taken off. */
  joints(n: number, length: number, into: P[] = []): P[] {
    const q = this.path, step = length / (n - 1), w = this.way; let i = 1, left = 0, seg = gap(q[0], q[1]) || 1e-6;
    for (let k = 0; k < n; k++) { const s = k * step - this.out, o = (into[k] ??= { x: 0, y: 0, z: 0 }); if (s <= 0) { o.x = q[0].x - w.x * s; o.y = q[0].y - w.y * s; o.z = q[0].z - w.z * s; continue; } while (s > left + seg && i < q.length - 1) { left += seg; i++; seg = gap(q[i], q[i - 1]) || 1e-6; } const t = (s - left) / seg, a = q[i - 1], b = q[i]; o.x = a.x + (b.x - a.x) * t; o.y = a.y + (b.y - a.y) * t; o.z = a.z + (b.z - a.z) * t; }
    into.length = n; for (let r = 0; r < 2; r++) { let px = into[0].x, py = into[0].y, pz = into[0].z; for (let k = 1; k < n - 1; k++) { const o = into[k], e = into[k + 1], x = o.x, y = o.y, z = o.z; o.x = (px + 2 * x + e.x) / 4; o.y = (py + 2 * y + e.y) / 4; o.z = (pz + 2 * z + e.z) / 4; px = x; py = y; pz = z; } } return into;
  }
  /** No eel folds like a ruler: takes out every bend sharper than `most` (radians from one joint to the next), from a head that points along `face`. */
  supple(into: P[], length: number, face: P, most: number): void {
    const n = into.length, step = length / (n - 1); let dx = -face.x, dy = -face.y, dz = -face.z, l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    for (let k = 1; k < n; k++) {
      const a = into[k - 1], e = into[Math.min(n - 1, k + 1)], d = into[Math.max(0, Math.min(n - 1, k + 1) - 1)], far = k === n - 1 ? 1 : 0; let x = e.x + (e.x - d.x) * far - a.x, y = e.y + (e.y - d.y) * far - a.y, z = e.z + (e.z - d.z) * far - a.z; l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const c = clamp(x * dx + y * dy + z * dz, -1, 1), by = Math.acos(c), cap = k < 3 ? most * 0.3 : most; if (by > cap) { let ux = x - dx * c, uy = y - dy * c, uz = z - dz * c; l = Math.hypot(ux, uy, uz); if (l < 1e-4) { ux = dz; uy = 0; uz = -dx; l = Math.hypot(ux, uz) || 1; } const C = Math.cos(cap), S = Math.sin(cap) / l; x = dx * C + ux * S; y = dy * C + uy * S; z = dz * C + uz * S; }
      dx = x; dy = y; dz = z; const o = into[k]; o.x = a.x + x * step; o.y = a.y + y * step; o.z = a.z + z * step;
    }
  }
  /** Turns the whole of it about an upright line. */
  swing(x: number, z: number, by: number): void { const c = Math.cos(by), s = Math.sin(by); for (const p of this.path) { const a = p.x - x, b = p.z - z; p.x = x + a * c + b * s; p.z = z - a * s + b * c; } }
}

/** How thick the foot of a sponge is. */
export const stout = (s: Sponge): number => Math.max(1.3, s.h * 0.055);
/** How far from the middle of a stem the body lies when it is wound round it. */
export const hug = (s: Sponge, length: number): number => stout(s) + 0.028 * length + 1.1;
/** The stem that a head at this place could wind round. */
export function stem(list: readonly Sponge[], h: P, length: number): Sponge | null { let best: Sponge | null = null, d = Infinity; for (const s of list) { const k = Math.hypot(s.x - h.x, s.z - h.z) - hug(s, length); if (k < d && k < 5 + length * 0.1 && h.y - bed(s.x, s.z) < s.h * 1.05) { d = k; best = s; } } return best; }

/** Winding round a stem. Once enough of the body is round it, it holds, and turns the head towards whatever the animal looks at. */
export class Coil {
  on: Sponge | null = null; a = 0; r = 0; y = 0; /** Which way round. */ dir: 1 | -1 = 1; turns = 0; firm = false;
  begin(s: Sponge, h: P, yaw: number): void { this.on = s; this.a = Math.atan2(h.x - s.x, h.z - s.z); this.r = Math.max(hug(s, 0), Math.hypot(h.x - s.x, h.z - s.z)); this.y = h.y; this.dir = Math.cos(yaw - this.a - Math.PI / 2) >= 0 ? 1 : -1; this.turns = 0; this.firm = false; }
  end(): void { this.on = null; this.firm = false; }
  /** The way the head points. */ get yaw(): number { return wrapAngle(this.a + this.dir * Math.PI / 2); }
  /** Moves the head on. `keep` goes round for as long as it is asked to, as a pup does after a shrimp; otherwise it stops when it holds. `wait` stops it for a moment, in front of somebody it has shut in. */
  update(dt: number, length: number, trail: Trail, look: number, keep: boolean, high: number, wait = false): P {
    const s = this.on!, R = hug(s, length), v = (keep ? 26 : 8 + 26 * Math.sqrt(length / 20)) * (this.firm || wait ? 0 : 1); this.r = damp(this.r, R, 7, dt); this.y += clamp(high - this.y, -18 * dt, 18 * dt);
    if (!this.firm) { const by = (v / Math.max(this.r, R)) * dt; this.a += by * this.dir; this.turns += by / 6.2832; this.y += (by / 6.2832) * length * 0.045; if (!keep && this.turns * 6.2832 * R > Math.min(length * 0.82, 6.2832 * R * 1.35)) this.firm = true; }
    else { const by = clamp(wrapAngle(look - this.yaw) * 5, -4.2, 4.2) * dt; this.a += by; trail.swing(s.x, s.z, by); }
    return { x: s.x + Math.sin(this.a) * this.r, y: this.y, z: s.z + Math.cos(this.a) * this.r };
  }
}
/** How far the head shoots out. Without a stem to hold on to, the body has nothing to push against. */
export const reach = (length: number, firm: boolean): number => (firm ? 0.52 : 0.13) * length + (firm ? 2 : 1.6);

/** A shrimp that holds on to the stem of a sponge. */
export interface Clinger extends P { stem: Sponge; /** Where round the stem it sits. */ a: number; up: number; state: 'on' | 'leap' | 'gone'; left: number; length: number; yaw: number; snap: number; seed: number; /** Seconds for which it has had nowhere to go. */ shut: number; from: P }
export class Clingers {
  readonly list: Clinger[] = []; private stems: readonly Sponge[]; private rand: () => number;
  constructor(stems: readonly Sponge[], count = 34, rand: () => number = Math.random) { this.stems = stems; this.rand = rand; for (let i = 0; i < count; i++) this.list.push({ x: 0, y: -999, z: 0, stem: stems[0], a: 0, up: 0, state: 'gone', left: 0, length: lerp(1.9, 2.8, rand()), yaw: 0, snap: 0, seed: rand() * 9, shut: 0, from: { x: 0, y: 0, z: 0 } }); }
  private ring(c: Clinger): number { return stout(c.stem) + 0.5; }
  private sit(c: Clinger, s: Sponge): void { c.stem = s; c.a = this.rand() * 6.283; c.up = lerp(0.18, 0.4, this.rand()) * s.h; c.state = 'on'; c.shut = 0; this.hold(c); }
  private hold(c: Clinger): void { const r = this.ring(c); c.x = c.stem.x + Math.sin(c.a) * r; c.z = c.stem.z + Math.cos(c.a) * r; c.y = bed(c.stem.x, c.stem.z) + c.up; }
  gather(me: P, far: number): void { this.list.forEach((c, i) => this.find(c, me, i < 6 ? 14 : 60, i < 6 ? 80 : far)); }
  private find(c: Clinger, me: P, near: number, far: number): void {
    const ok = this.stems.filter((s) => { const d = Math.hypot(s.x - me.x, s.z - me.z); return d > near && d < far && !this.list.some((o) => o !== c && o.state === 'on' && o.stem === s); }); if (!ok.length) { c.state = 'gone'; c.left = 4; return; } this.sit(c, ok[Math.floor(this.rand() * ok.length)]);
  }
  /** It lets go and darts to another stem close by. */
  spring(c: Clinger, from: P): void {
    const near = this.stems.filter((s) => { const d = Math.hypot(s.x - c.x, s.z - c.z); return s !== c.stem && d > 9 && d < 95 && Math.hypot(s.x - from.x, s.z - from.z) > 12; }), way = Math.atan2(c.x - from.x, c.z - from.z); near.sort((a, b) => Math.abs(wrapAngle(Math.atan2(a.x - c.x, a.z - c.z) - way)) * 30 + Math.hypot(a.x - c.x, a.z - c.z) - Math.abs(wrapAngle(Math.atan2(b.x - c.x, b.z - c.z) - way)) * 30 - Math.hypot(b.x - c.x, b.z - c.z));
    c.from = { x: c.x, y: c.y, z: c.z }; if (near.length) { c.stem = near[Math.floor(this.rand() * Math.min(3, near.length))]; c.a = this.rand() * 6.283; c.up = lerp(0.18, 0.4, this.rand()) * c.stem.h; } c.state = 'leap'; c.left = 1; c.snap = 1; c.shut = 0;
  }
  closest(m: P, far: number): Clinger | null { let best: Clinger | null = null, d = far; for (const c of this.list) { if (c.state === 'gone') continue; const k = gap(c, m); if (k < d) { d = k; best = c; } } return best; }
  take(c: Clinger): void { c.state = 'gone'; c.left = 16 + this.rand() * 12; }
  /** `body` is the eel from snout to tail. Returns the shrimp that is shut in between the head and the rest of the body, if there is one. */
  update(dt: number, body: P[], length: number, rush: boolean, far: number): Clinger | null {
    const h = body[0]; let shut: Clinger | null = null;
    for (const c of this.list) {
      c.snap = damp(c.snap, 0, 3.5, dt); if (c.state === 'gone') { if ((c.left -= dt) <= 0) this.find(c, h, 110, far); continue; }
      if (c.state === 'leap') { c.left -= dt * 1.25; const t = smooth(0, 1, 1 - c.left), r = this.ring(c), x = c.stem.x + Math.sin(c.a) * r, z = c.stem.z + Math.cos(c.a) * r, y = bed(c.stem.x, c.stem.z) + c.up; c.yaw = Math.atan2(c.from.x - x, c.from.z - z); c.x = lerp(c.from.x, x, t); c.z = lerp(c.from.z, z, t); c.y = lerp(c.from.y, y, t) + 5 * Math.sin(t * Math.PI); if (c.left <= 0) { c.state = 'on'; this.hold(c); } continue; }
      const s = c.stem, d = Math.hypot(h.x - s.x, h.z - s.z), low = Math.abs(h.y - c.y); c.yaw = c.a + Math.PI / 2; if (d > far * 1.15) { this.find(c, h, far * 0.6, far); continue; }
      if (d > 26 + length * 0.3 || low > 16) { c.shut = Math.max(0, c.shut - dt); this.hold(c); continue; } if (rush && d < 24) { this.spring(c, h); continue; }
      // It slips round to the far side, but not past a body that lies round the stem.
      const r = this.ring(c), from = wrapAngle(c.a - Math.atan2(h.x - s.x, h.z - s.z)), way = from >= 0 ? 1 : -1, close = smooth(30, 9, d), want = Math.PI * 0.9 - Math.abs(from); let free = want > 0 ? 1 : 0, wall = false;
      if (free) for (let i = Math.ceil(body.length * 0.2); i < body.length; i++) { const b = body[i], k = Math.hypot(b.x - s.x, b.z - s.z); if (k > hug(s, length) + 3 || Math.abs(b.y - c.y) > 7) continue; const e = way * wrapAngle(Math.atan2(b.x - s.x, b.z - s.z) - c.a); if (e > -0.1 && e < 0.55) { wall = true; free = 0; break; } }
      c.a += way * free * (36 * close / (r + 2.2)) * dt; c.yaw = c.a + way * Math.PI / 2; if (wall && Math.abs(from) < 2.2) { c.shut += dt; if (!shut || gap(c, h) < gap(shut, h)) shut = c; if (c.shut > 2.4 * mode.warn) { this.spring(c, h); continue; } } else c.shut = Math.max(0, c.shut - dt * 2); this.hold(c);
    }
    return shut;
  }
}

/** A fish that passes among the sponges. */
export interface Caller extends P { id: 'harpagofututor' | 'falcatusmale'; length: number; yaw: number; pitch: number; speed: number; turn: number; phase: number; fear: number; gone: number; held: boolean; left: number; goal: P; near: boolean; seed: number }
/** What the fish make of the eel. `shown` is how much of its body sticks out of the sponges, 0 to 1. */
export interface Lurk { head: P; length: number; /** Seconds without moving. */ still: number; speed: number; shown: number }
/** They come to look at stems and at whatever lives on them, also near somebody who has kept still for a moment. The larger ones first look whether a tail sticks out. */
export class Callers {
  readonly list: Caller[] = []; private rand: () => number; private stands: readonly Thicket[]; private clock = 0; /** Which kind comes now, or none. */ kind: Caller['id'] | null = null; /** Somebody has turned away because of the tail. */ warned = 0; /** After a few misses in a row more of them come, and closer, so that nobody waits long for the next try. */ eager = false;
  constructor(stands: readonly Thicket[], count = 5, rand: () => number = Math.random) { this.rand = rand; this.stands = stands; for (let i = 0; i < count; i++) this.list.push({ id: 'harpagofututor', x: 0, y: -999, z: 0, length: 14, yaw: 0, pitch: 0, speed: 0, turn: 0, phase: rand() * 9, fear: 0, gone: 1, held: false, left: 0, goal: { x: 0, y: 0, z: 0 }, near: false, seed: rand() }); }
  private high(c: Caller): number { return c.id === 'harpagofututor' ? lerp(8, 16, c.seed) : lerp(20, 36, c.seed); }
  private put(c: Caller, me: P, near: number, far: number): void { c.id = this.kind ?? c.id; c.length = c.id === 'harpagofututor' ? lerp(12, 17, c.seed) : lerp(22, 27, c.seed); let x = 0, z = 0; for (let k = 0; k < 30; k++) { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()); x = me.x + Math.sin(a) * d; z = me.z + Math.cos(a) * d; if (Math.hypot(x, z) < GULCH * 0.9) break; } Object.assign(c, { x, z, y: bed(x, z) + this.high(c), gone: 0, held: false, fear: 0, near: false, speed: 10, turn: 0, left: 0, yaw: Math.atan2(me.x - x, me.z - z) }); this.next(c, me, 0); }
  gather(me: P, kind: Caller['id'] | null): void { this.kind = kind; this.list.forEach((c, i) => { c.held = false; if (kind) this.put(c, me, 60 + i * 24, 90 + i * 30); else { c.gone = 1e9; c.y = -999; } }); }
  /** Where to next: past somebody who keeps still, or to another place among the sponges nearby. */
  private next(c: Caller, me: P, lure: number): void {
    c.near = lure > 0 && this.list.filter((o) => o !== c && o.near && o.gone <= 0 && o.fear <= 0).length < (this.eager ? 3 : 2); let x = 0, z = 0, y = 0;
    if (c.near) { const a = Math.atan2(c.x - me.x, c.z - me.z) + (this.rand() - 0.5) * 1.5, d = lure * lerp(0.4, this.eager ? 0.8 : 1.15, this.rand()); x = me.x + Math.sin(a) * d; z = me.z + Math.cos(a) * d; y = me.y + (this.rand() - 0.4) * lure * 0.5; c.left = 1.5 + this.rand() * 1.5; }
    else { const all = [...this.stands].sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z)).slice(0, 3), t = all[Math.floor(this.rand() * all.length)], a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * t.r * 1.1; x = t.x + Math.sin(a) * d; z = t.z + Math.cos(a) * d; y = bed(x, z) + this.high(c); c.left = 0.8 + this.rand() * 2; }
    c.goal = { x, y: Math.max(bed(x, z) + 4, y), z };
  }
  scare(from: P, r: number): void { for (const c of this.list) if (c.gone <= 0 && !c.held && gap(c, from) < r) { c.fear = this.eager ? 1 : 2.2; c.near = false; c.yaw += clamp(wrapAngle(Math.atan2(c.x - from.x, c.z - from.z) - c.yaw), -1.2, 1.2); } }
  closest(m: P, far: number): Caller | null { let best: Caller | null = null, d = far; for (const c of this.list) { if (c.gone > 0 || c.held) continue; const k = gap(c, m); if (k < d) { d = k; best = c; } } return best; }
  take(c: Caller): void { c.held = false; c.gone = 3 + this.rand() * 3; c.y = -999; }
  update(dt: number, me: Lurk, blocked: (p: P) => number): void {
    this.clock += dt; this.warned = Math.max(0, this.warned - dt); const h = me.head, calm = me.still > 0.7, lure = calm ? me.length * 0.5 + 2 : 0;
    for (const c of this.list) {
      if (c.held || !this.kind) continue; if (c.gone > 0) { if ((c.gone -= dt) <= 0) this.put(c, h, 190, 230); continue; }
      const d = gap(c, h), big = c.id === 'falcatusmale', spots = big && me.shown > 0.06 && d < 78; if (Math.hypot(c.x - h.x, c.z - h.z) > 300) { this.put(c, h, 190, 230); continue; }
      if (c.fear <= 0 && ((!calm && d < (26 + me.length * 0.35) * (0.55 + me.speed / 60)) || spots)) { if (spots && calm) this.warned = 3; c.fear = 1.8; c.near = false; }
      c.fear = Math.max(0, c.fear - dt); const gx = c.goal.x - c.x, gy = c.goal.y - c.y, gz = c.goal.z - c.z, far = Math.hypot(gx, gz);
      if (c.fear <= 0) { if (calm && !c.near && d < 260 && !(big && me.shown > 0.06) && this.list.filter((o) => o.near && o.gone <= 0).length < (this.eager ? 3 : 2)) this.next(c, h, lure); else if (far < 7) { if ((c.left -= dt) <= 0) this.next(c, h, calm && (!c.near || this.rand() < 0.3) ? lure : 0); } }
      let want = c.fear > 0.1 ? Math.atan2(c.x - h.x, c.z - h.z) + 0.5 * Math.sin(c.seed * 40) : far > 5 ? Math.atan2(gx, gz) : c.yaw + 0.8 * Math.sin(this.clock * 0.9 + c.seed * 20);
      const ahead = { x: c.x + Math.sin(c.yaw) * (c.length * 0.5 + 5), y: c.y, z: c.z + Math.cos(c.yaw) * (c.length * 0.5 + 5) }, hit = blocked(ahead); if (hit) want = c.yaw + hit * 1.3;
      const top = (big ? 30 : 22) * (c.near && far > 40 ? 2 : 1), v = c.fear > 0 ? 82 : far > 5 ? top * clamp(far / 26, 0.4, 1) : 6, off = wrapAngle(want - c.yaw); c.turn = damp(c.turn, clamp(off * 4, -3.6, 3.6), 8, dt); c.yaw += c.turn * dt; c.speed = damp(c.speed, v * Math.max(0.35, Math.cos(off)), c.fear > 0 ? 6 : 2.5, dt);
      c.x += Math.sin(c.yaw) * c.speed * dt; c.z += Math.cos(c.yaw) * c.speed * dt; const up = clamp(gy * 1.2, -14, 14); c.y = Math.max(bed(c.x, c.z) + 3, c.y + up * dt); c.pitch = damp(c.pitch, clamp(Math.atan2(up, Math.max(16, c.speed)), -0.4, 0.4), 4, dt); c.phase += dt * (2.4 + c.speed * 0.16);
    }
  }
}

/** A fish that lies stunned on the floor of the basin. */
export interface Stunned extends P { id: 'falcatusmale' | 'harpagofututor' | 'allenypterus'; length: number; yaw: number; taken: boolean }
/** How high the bad water stands over the floor at each dive, and what is left of a breath by then: every dive is a deeper one. */
export const DEPTHS = [30, 50, 70, 90], DIVES = DEPTHS.length, HOLD = 8.5, SPENT = [1, 0.94, 0.88, 0.82];
export type Dived = 'surge' | 'seized' | 'dropped' | 'fed' | 'done' | 'choked' | null;
/** The last chapter: the bad water lies on the floor of the basin with stunned fish in it. Down for one, up with it before the breath runs out. Now and then a wave lifts the whole layer. */
export class Dives {
  fed = 0; fish: Stunned[] = []; carried: Stunned | null = null; breath = 1; /** The height of its surface. */ top = LOW; /** A wave that is about to come or passes, 0 to 1. */ surge = 0; private clock = 0; private next = 11; private wave = 0; private gulp = 0; private rand: () => number; over = false; private level = LOW;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get floor(): number { return LOW + 4; }
  /** Seconds until the wave is here, or -1. */ get due(): number { return this.wave > 0 && this.surge <= 0 ? this.wave : -1; }
  begin(me: P, fed = 0): void { this.fed = fed; this.over = false; this.carried = null; this.breath = 1; this.surge = this.wave = this.gulp = 0; this.next = 12; this.level = this.floor + DEPTHS[Math.min(fed, DIVES - 1)]; this.top = this.level; this.strew(me, 80, 140); }
  private strew(me: P, near: number, far: number): void {
    const ids: Stunned['id'][] = ['harpagofututor', 'allenypterus', 'falcatusmale', 'falcatusmale']; this.fish = []; for (let i = 0; i < 3; i++) { let x = 0, z = 0; for (let k = 0; k < 60; k++) { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()); x = me.x + Math.sin(a) * d; z = me.z + Math.cos(a) * d; if (bed(x, z) < LOW + 7 && Math.hypot(x, z) < GULCH * 0.8 && this.fish.every((f) => Math.hypot(f.x - x, f.z - z) > 45)) break; } const id = ids[Math.min(3, this.fed)]; this.fish.push({ id, x, y: bed(x, z) + 1.6, z, length: id === 'falcatusmale' ? 25 : id === 'harpagofututor' ? 16 : 14, yaw: this.rand() * 6.283, taken: false }); }
  }
  /** The mouth shuts here. */
  seize(m: P, r: number): boolean { if (this.carried || this.over) return false; let best: Stunned | null = null, d = r; for (const f of this.fish) { const k = gap(f, m) - f.length * 0.25; if (!f.taken && k < d) { d = k; best = f; } } if (!best) return false; best.taken = true; this.carried = best; this.gulp = 0; return true; }
  nearest(p: P): Stunned | null { let best: Stunned | null = null, d = Infinity; for (const f of this.fish) { const k = Math.hypot(f.x - p.x, f.z - p.z); if (!f.taken && k < d) { d = k; best = f; } } return best; }
  update(dt: number, h: P, me: P): Dived {
    this.clock += dt; if (this.over) { this.level = damp(this.level, this.floor + 96, 0.4, dt); this.top = this.level + 4 * Math.sin(this.clock * 0.7); this.breath = clamp(this.breath + dt / 4); return null; } let word: Dived = null;
    this.level = damp(this.level, this.floor + DEPTHS[Math.min(this.fed, DIVES - 1)], 0.5, dt);
    if (this.wave <= 0 && this.surge <= 0) { if ((this.next -= dt) <= 0) { this.wave = 3.2 * mode.warn; word = 'surge'; } } else if (this.wave > 0) { if ((this.wave -= dt) <= 0) this.surge = 1e-3; } else { this.surge += dt / 5.5; if (this.surge >= 1) { this.surge = 0; this.next = 11 + this.rand() * 5; } }
    this.top = this.level + 5 * Math.sin(this.clock * 0.8) + 34 * Math.sin(Math.PI * this.surge) ** 1.5; const under = h.y < this.top; this.breath = under ? this.breath - (dt * mode.air) / (HOLD * SPENT[Math.min(this.fed, DIVES - 1)]) : clamp(this.breath + dt / 5); if (this.breath <= 0) { this.breath = 0; return 'choked'; }
    if (this.carried) { if (under) this.gulp = 0; else if ((this.gulp += dt) > 0.9) { this.carried = null; this.fed++; if (this.fed >= DIVES) { this.over = true; return 'done'; } this.strew(me, 90 + this.fed * 15, 150 + this.fed * 20); return 'fed'; } }
    return word;
  }
  get progress(): number { return clamp((this.fed + (this.carried ? 0.5 : 0)) / DIVES); }
}
