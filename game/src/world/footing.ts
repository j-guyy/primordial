import { clamp, damp } from '../core/noise.ts';

/**
 * Walking on land, on anything that can be stood on: uneven ground, the stems of plants, and up from one to the other. Nothing is drawn here, and no
 * size is built in: one unit is whatever the level says, so it serves a springtail as well as an animal of a metre.
 */
export type V3 = [number, number, number];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** `v` turned about the axis `k` (one unit long). */
export const spin = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), w = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + w[0] * s + k[0] * d, v[1] * c + w[1] * s + k[1] * d, v[2] * c + w[2] * s + k[2] * d]; };

export interface Ground { height(x: number, z: number): number }
/** One piece of a plant without a fork: points from its foot to its tip, each with half its width. */
export interface Stem { points: V3[]; radii: number[]; /** The piece it grows out of, and how far up that one. */ parent?: number; from?: number; /** What grows here, for whoever asks. */ kind?: string; /** Lies on the ground, so that one steps onto it instead of climbing it. */ lies?: boolean }
interface Laid extends Stem { id: number; /** How far along it each point is. */ at: number[]; long: number; kids: number[] }
/** A place on a stem: how far along it, the middle of the stem there, half its width, and which way it grows. */
export interface Hold { stem: number; along: number; middle: V3; r: number; way: V3 }

/** Every stem that can be climbed, sorted into square cells of the ground so that the nearest is found at once. */
export class Stems {
  readonly list: Laid[] = []; private cells = new Map<string, number[]>(); private twins = new Map<number, number>(); private readonly cell: number;
  constructor(cell = 12) { this.cell = cell; }
  add(s: Stem): number {
    const id = this.list.length, at = [0]; for (let i = 1; i < s.points.length; i++) at.push(at[i - 1] + Math.hypot(...sub(s.points[i], s.points[i - 1])));
    this.list.push({ ...s, id, at, long: at[at.length - 1], kids: [] }); if (s.parent !== undefined) this.list[s.parent].kids.push(id);
    // Each piece is entered in all the cells it runs through.
    const C = this.cell; for (let i = 1; i < s.points.length; i++) { const [a, b] = [s.points[i - 1], s.points[i]], r = Math.max(s.radii[i], s.radii[i - 1]); for (let x = Math.floor((Math.min(a[0], b[0]) - r) / C); x <= Math.floor((Math.max(a[0], b[0]) + r) / C); x++) for (let z = Math.floor((Math.min(a[2], b[2]) - r) / C); z <= Math.floor((Math.max(a[2], b[2]) + r) / C); z++) { const k = `${x} ${z}`, l = this.cells.get(k); if (l) { if (l[l.length - 2] !== id || l[l.length - 1] !== i) l.push(id, i); } else this.cells.set(k, [id, i]); } }
    return id;
  }
  /** Another stem that ends where this one does, as the two halves of an arch do, or -1. */
  twin(id: number): number { const known = this.twins.get(id); if (known !== undefined) return known; const s = this.list[id], p = s.points[s.points.length - 1], C = this.cell, l = this.cells.get(`${Math.floor(p[0] / C)} ${Math.floor(p[2] / C)}`) ?? []; let best = -1; for (let k = 0; k < l.length; k += 2) { const o = this.list[l[k]], q = o.points[o.points.length - 1]; if (o.id !== id && Math.hypot(...sub(p, q)) < s.radii[s.radii.length - 1]) { best = o.id; break; } } this.twins.set(id, best); return best; }
  /** The place this far along a stem. */
  hold(stem: number, along: number): Hold { const s = this.list[stem], d = clamp(along, 0, s.long); let i = 1; while (i < s.at.length - 1 && s.at[i] < d) i++; const a = s.points[i - 1], b = s.points[i], t = (d - s.at[i - 1]) / (s.at[i] - s.at[i - 1] || 1); return { stem, along: d, middle: add(a, sub(b, a), t), r: s.radii[i - 1] + (s.radii[i] - s.radii[i - 1]) * t, way: unit(sub(b, a)) }; }
  /** The nearest stem whose skin is within `reach` of a point, and how far off it is. */
  near(p: V3, reach: number, allow?: (s: Stem) => boolean): (Hold & { gap: number }) | null {
    const C = this.cell; let best: (Hold & { gap: number }) | null = null, d = reach;
    for (let x = Math.floor((p[0] - reach) / C); x <= Math.floor((p[0] + reach) / C); x++) for (let z = Math.floor((p[2] - reach) / C); z <= Math.floor((p[2] + reach) / C); z++) {
      const l = this.cells.get(`${x} ${z}`); if (!l) continue;
      for (let k = 0; k < l.length; k += 2) { const s = this.list[l[k]], i = l[k + 1]; if (allow && !allow(s)) continue; const a = s.points[i - 1], ab = sub(s.points[i], a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1)), m = add(a, ab, t), r = s.radii[i - 1] + (s.radii[i] - s.radii[i - 1]) * t, gap = Math.hypot(...sub(p, m)) - r; if (gap < d) { d = gap; best = { stem: s.id, along: s.at[i - 1] + t * (s.at[i] - s.at[i - 1]), middle: m, r, way: unit(ab), gap }; } }
    } return best;
  }
}

/** Where a foot can stand: the ground, or a stem if there is one within reach. */
export class Footing {
  readonly ground: Ground; readonly stems: Stems;
  constructor(ground: Ground, stems = new Stems()) { this.ground = ground; this.stems = stems; }
  /** Which way is up out of the ground here, felt over a square of this size. */
  slope(x: number, z: number, size: number): V3 { const h = this.ground, e = size / 2; return unit([h.height(x - e, z) - h.height(x + e, z), 2 * e, h.height(x, z - e) - h.height(x, z + e)]); }
  /** The place nearest to `p` that a foot can stand on. On a stem, a foot never lets go of it for the ground. */
  foot(p: V3, reach: number, on: number | null = null): V3 {
    const h = this.stems.near(p, on === null ? reach : 1e3 > reach * 4 ? reach * 4 : 1e3, on === null ? undefined : (s) => s === this.stems.list[on] || s.parent === on || this.stems.list[on].parent === (s as Laid).id);
    const y = this.ground.height(p[0], p[2]); if (!h || (on === null && Math.abs(p[1] - y) <= Math.abs(h.gap))) return [p[0], y, p[2]];
    const out = unit(sub(p, h.middle)); return add(h.middle, out, h.r);
  }
}

export interface Wish { /** Which way to go over the ground, up to 1 long. */ x: number; z: number; /** The same for the player: on a stem, up it and round it. */ up: number; round: number }
/** How an animal goes about on land. Lengths and speeds are in units and seconds. */
export interface Stride { /** How high the middle of the body is carried. */ ride: number; speed: number; /** Share of its speed that it keeps when climbing. */ climb: number; /** How fast it turns, in radians per second. */ nimble: number; /** How quickly it gets going and stops, per second. */ brisk: number; /** Half its length, over which it feels the slope. */ half: number; fall: number; /** The fastest it can fall: small animals are held up by the air. */ most: number }

/**
 * One body on land. It stands on the ground or holds on to a stem, tilts with whatever it stands on, and may let go, leap and land again. `up` points
 * out of the surface and `ahead` along it, so a model needs nothing else to stand right, even head down on a stem.
 */
export class Climber {
  p: V3 = [0, 0, 0]; up: V3 = [0, 1, 0]; ahead: V3 = [0, 0, 1]; v: V3 = [0, 0, 0]; /** The stem it is on. */ stem: number | null = null; along = 0; /** In the air. */ loose = false; /** How fast it goes over the surface, and seconds since it last let go. */ pace = 0; free = 9; /** How hard it came down, once, for a sound or a puff of dust. */ landed = 0;
  /** Speed up the stem and round it, eased. */ private vs = 0; private vr = 0; /** Which way the body lies from the middle of the stem. */ private out: V3 = [0, 0, 1];
  readonly footing: Footing;
  constructor(footing: Footing) { this.footing = footing; }
  get yaw(): number { return Math.atan2(this.ahead[0], this.ahead[2]); }
  place(x: number, z: number, yaw: number, ride = 0): void { this.stem = null; this.loose = false; this.v = [0, 0, 0]; this.vs = this.vr = this.pace = 0; this.up = [0, 1, 0]; this.ahead = [Math.sin(yaw), 0, Math.cos(yaw)]; this.p = [x, this.footing.ground.height(x, z) + ride, z]; }
  /** Takes hold of a stem close by. False if there is none. */
  grab(reach: number, s: Stride, allow?: (x: Stem) => boolean): boolean {
    const h = this.footing.stems.near(this.p, reach, (x) => !x.lies && (!allow || allow(x))); if (!h) return false;
    const off = sub(this.p, h.middle), flat = add(off, h.way, -dot(off, h.way)); this.out = Math.hypot(...flat) > 1e-4 ? unit(flat) : unit(cross(h.way, [1, 0, 0])); this.stem = h.stem; this.along = Math.max(h.along, Math.min(s.half * 0.6, this.footing.stems.list[h.stem].long * 0.4)); this.landed = this.loose ? Math.hypot(...this.v) : 0; this.loose = false; this.vs = this.vr = 0; this.v = [0, 0, 0]; return true;
  }
  /** Lets go, with this push. */
  leap(v: V3): void { this.stem = null; this.loose = true; this.free = 0; this.v = v; }

  update(dt: number, want: Wish, s: Stride): void {
    this.free += dt; this.landed = 0; if (this.loose) { this.fly(dt, s); return; } if (this.stem !== null) { this.climb(dt, want, s); return; }
    const go = Math.min(1, Math.hypot(want.x, want.z)), k = 1 - Math.exp(-s.brisk * dt), n = this.footing.slope(this.p[0], this.p[2], s.half * 1.6), steep = 0.35 + 0.65 * n[1];
    this.v[0] += (want.x * s.speed * steep - this.v[0]) * k; this.v[2] += (want.z * s.speed * steep - this.v[2]) * k; this.p[0] += this.v[0] * dt; this.p[2] += this.v[2] * dt; this.pace = Math.hypot(this.v[0], this.v[2]);
    // It rides on the ground under its whole length, so that a pebble lifts it a little and not all at once.
    const q = this.ahead, H = (d: number) => this.footing.ground.height(this.p[0] + q[0] * d, this.p[2] + q[2] * d), y = Math.max(H(0), (H(s.half * 0.7) + H(-s.half * 0.7)) / 2) + s.ride; this.p[1] = damp(this.p[1], y, 14, dt); if (this.p[1] < y - s.ride * 0.5) this.p[1] = y - s.ride * 0.5;
    this.lean(n, 9, dt); if (go > 0.05) this.face([want.x, 0, want.z], s.nimble, dt);
  }
  /** Up, down and round a stem. At a fork it takes the branch on its own side, and at the foot it steps down. */
  private climb(dt: number, want: Wish, s: Stride): void {
    const S = this.footing.stems, k = 1 - Math.exp(-s.brisk * dt), v = s.speed * s.climb, l = Math.max(1, Math.hypot(want.up, want.round)); this.vs += ((want.up / l) * v - this.vs) * k; this.vr += ((want.round / l) * v - this.vr) * k; this.along += this.vs * dt;
    let me = S.list[this.stem!];
    if (this.along > me.long) {
      let best = -1, most = -2; for (const id of me.kids) { const c = S.list[id]; if ((c.from ?? me.long) < me.long * 0.98) continue; const h = S.hold(id, Math.min(c.long, 1)), side = dot(h.way, this.out); if (side > most) { most = side; best = id; } }
      if (best >= 0) { this.along -= me.long; this.stem = best; me = S.list[best]; } else if (S.twin(this.stem!) >= 0 && S.list[S.twin(this.stem!)].kids.length) { this.stem = S.twin(this.stem!); me = S.list[this.stem]; this.along = me.long; } else { this.along = me.long; this.vs = Math.min(0, this.vs); }
    } else if (this.along < 0) {
      if (me.parent !== undefined) { const up = S.list[me.parent]; this.along = clamp((me.from ?? up.long) + this.along, 0, up.long); this.stem = me.parent; me = up; }
      else { this.stem = null; this.v = [this.out[0] * s.speed * 0.4, 0, this.out[2] * s.speed * 0.4]; return; }
    }
    const h = S.hold(this.stem!, this.along), r = h.r + s.ride, side = cross(h.way, this.out); let o = add(this.out, side, (this.vr * dt) / r); o = unit(add(o, h.way, -dot(o, h.way))); this.out = o;
    // Down where the foot of the stem goes into the ground, it stands on the ground again.
    const to = add(h.middle, o, r), low = this.footing.ground.height(to[0], to[2]) + s.ride; if (this.vs < 0 && to[1] < low && me.parent === undefined) { this.stem = null; this.v = [o[0] * s.speed * 0.4, 0, o[2] * s.speed * 0.4]; return; }
    const e = 1 - Math.exp(-13 * dt); this.p = add(this.p, sub(to, this.p), e); this.pace = Math.hypot(this.vs, this.vr); this.lean(o, 9, dt);
    if (this.pace > v * 0.08) this.face(add([h.way[0] * this.vs, h.way[1] * this.vs, h.way[2] * this.vs], cross(h.way, o), this.vr), s.nimble, dt);
  }
  private fly(dt: number, s: Stride): void {
    this.v[1] = Math.max(-s.most, this.v[1] - s.fall * dt); this.p = add(this.p, this.v, dt); this.pace = 0; this.lean([0, 1, 0], 4, dt); const y = this.footing.ground.height(this.p[0], this.p[2]) + s.ride;
    if (this.p[1] <= y) { this.landed = Math.hypot(...this.v); this.p[1] = y; this.loose = false; this.v = [this.v[0] * 0.3, 0, this.v[2] * 0.3]; }
  }
  /** Turns `up` this way, and keeps `ahead` along the surface. */
  private lean(n: V3, rate: number, dt: number): void { const k = 1 - Math.exp(-rate * dt), was = this.up; this.up = unit(add(was, sub(n, was), k)); if (!Number.isFinite(this.up[0]) || Math.hypot(...this.up) < 0.5) this.up = n; const a = add(this.ahead, this.up, -dot(this.ahead, this.up)); this.ahead = Math.hypot(...a) > 1e-3 ? unit(a) : unit(cross(this.up, [1, 0, 0])); }
  private face(way: V3, rate: number, dt: number): void { const w = unit(add(way, this.up, -dot(way, this.up))), a = Math.atan2(dot(cross(this.ahead, w), this.up), dot(this.ahead, w)); if (!Number.isFinite(a)) return; this.ahead = unit(spin(this.ahead, this.up, clamp(a * (1 - Math.exp(-rate * 1.6 * dt)), -rate * dt, rate * dt))); }
}

/** Head down, turn and roll, as the bones of rig.ts want them, for a body that lies along `ahead` with its back to `up`. */
export function turns(ahead: V3, up: V3): V3 { const nod = Math.asin(clamp(-ahead[1], -1, 1)), side = Math.atan2(ahead[0], ahead[2]), cx = Math.cos(nod), level: V3 = [Math.cos(side), 0, -Math.sin(side)], roll = Math.atan2(up[0] * level[0] + up[2] * level[2], cx > 1e-3 ? up[1] / cx : 1); return [nod, side, -roll]; }
