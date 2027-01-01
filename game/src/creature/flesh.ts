import * as THREE from 'three/webgpu';
import { sight } from '../core/thrift.ts';
import { attribute, cameraViewMatrix, dFdx, dFdy, float, instanceIndex, int, ivec2, mix, positionView, positionViewDirection, positionWorld, sin, smoothstep, texture, textureLoad, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, smooth } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { EYE, SOFT, hollow } from '../world/wet.ts';
import { watch } from '../core/watch.ts';
import { Flock, type P3 } from './kit.ts';

/**
 * Animals of flesh and bone. A shell can be put together from separate plates, as in rig.ts, but a shoulder has to flow into a chest. So the body is
 * described as a solid (`Solid`): a few simple shapes that melt into each other, from which a skin is cut. Every point of the skin remembers which bones
 * it hangs on and how much, so that it stretches and folds when they turn. Any number of one kind is one draw call.
 * One unit is the length of the animal, and its head is towards +z.
 */
type Fn = ((x: number, y: number, z: number) => number) & { /** A ball around it: its middle and its size. */ ball?: [number, number, number, number] };
/** Which bones a place hangs on, with their shares. */
export type Hold = number | ((p: P3) => [number, number][]);
interface Lump { d: Fn; k: number; hold: Hold; cut: boolean }
/** Two shapes joined with a soft fold of about the size `k`. */
const melt = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / (k || 1); return Math.min(a, b) - h * h * k * 0.25; };

export class Solid {
  readonly lumps: Lump[] = [];
  /** Any shape given by how far a place is from its skin: below 0 inside. */
  add(d: Fn, hold: Hold, k = 0.02): this { this.lumps.push({ d, k, hold, cut: false }); return this; }
  /** Takes a shape away from all that was added before it. */
  carve(d: Fn, k = 0.004): this { this.lumps.push({ d, k, hold: 0, cut: true }); return this; }
  /** Shapes farther off than this are not asked how far they are. */ reach = Infinity;
  at: Fn = (x, y, z) => { let s = 1e3; for (const l of this.lumps) { const o = l.d.ball; if (o) { const a = x - o[0], b = y - o[1], c = z - o[2], r = o[3] + l.k + this.reach; if (a * a + b * b + c * c > r * r) continue; } const d = l.d(x, y, z); if (l.cut) s = -melt(-s, d, l.k); else if (d < s + l.k) s = melt(s, d, l.k); } return s; };
  /** The bones that a place on the skin hangs on: the nearer a part, the more. */
  holds(p: P3, soft: number): [number, number][] {
    const by = new Map<number, number>(); for (const l of this.lumps) if (!l.cut) { const d = l.d(p[0], p[1], p[2]), w = Math.exp(-Math.max(d, -soft) / soft); if (w > 0.01) for (const [b, s] of typeof l.hold === 'number' ? [[l.hold, 1]] : l.hold(p)) by.set(b, (by.get(b) ?? 0) + w * s); }
    const all = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = all.reduce((a, b) => a + b[1], 0) || 1; return all.map(([b, w]) => [b, w / sum]);
  }
}
/** A trunk along z. `r(z)` gives half its width, its height above and below its middle line, and where that line is; `n` is 2 for round and more for boxy. */
export const loft = (back: number, front: number, r: (z: number) => { w: number; up: number; down: number; mid: number; n?: number }): Fn => (x, y, z) => {
  const c = clamp(z, back, front), s = r(c), h = y > s.mid ? s.up : s.down, n = s.n ?? 2, a = Math.abs(x) / s.w, b = Math.abs(y - s.mid) / h, q = n === 2 ? Math.hypot(a, b) : (a ** n + b ** n) ** (1 / n), d = (q - 1) * Math.min(s.w, h, Math.hypot(x, y - s.mid) / (q || 1) || 1); return z === c ? d : Math.hypot(Math.max(d, 0), z - c);
};
/** A limb from `a` to `b`, `ra` thick at the root and `rb` at the end, flattened along `thin` by `flat`. */
export const rod = (a: P3, b: P3, ra: number, rb: number, thin?: P3, flat = 1): Fn => {
  const v: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1e-9;
  const f: Fn = (x, y, z) => { const p = x - a[0], q = y - a[1], r = z - a[2], t = clamp((p * v[0] + q * v[1] + r * v[2]) / l), e = p - v[0] * t, f = q - v[1] * t, g = r - v[2] * t, R = ra + (rb - ra) * t; if (!thin) return Math.hypot(e, f, g) - R; const n = e * thin[0] + f * thin[1] + g * thin[2], rest = Math.sqrt(Math.max(0, e * e + f * f + g * g - n * n)); return (Math.hypot(rest, n / flat) - R) * (0.35 + 0.65 * flat); }; f.ball = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.sqrt(l) / 2 + Math.max(ra, rb)]; return f;
};
/** An egg with its axes along x, y and z. */
export const egg = (c: P3, r: P3): Fn => { const f: Fn = (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return (k - 1) * Math.min(r[0], r[1], r[2]); }; f.ball = [c[0], c[1], c[2], Math.max(r[0], r[1], r[2])]; return f; };

export interface Paint { color: P3; /** How far light passes through it. */ thin?: number; /** How strongly scales show. */ scales?: number; /** How strongly the pitted bone of a skull shows; -1 for the smooth lining of a mouth. */ bone?: number }
export interface Bone { name: string; parent: number; at: P3 }
const WIDE = 22;
/** The skin of one kind, ready to be drawn or measured. */
export class Hide {
  readonly bones: Bone[] = []; private data: number[] = []; private index: number[] = [];
  bone(name: string, parent: number, at: P3): number { this.bones.push({ name, parent, at }); return this.bones.length - 1; }
  id(name: string): number { return this.bones.findIndex((b) => b.name === name); }
  get points(): number { return this.data.length / WIDE; } get triangles(): number { return this.index.length / 3; }
  private put(p: P3, n: P3, c: Paint, holds: [number, number][], around: number): void {
    const h = [0, 1, 2, 3].map((i) => holds[i] ?? [0, 0]); this.data.push(...p, ...n, ...c.color, c.thin ?? 0, ...h.map((x) => x[0]), ...h.map((x) => x[1]), -p[2], around, c.scales ?? 0, c.bone ?? 0);
  }
  /** Cuts a skin from a solid inside a box, with corners `cell` apart. `soft` is over how long a way the skin passes from one bone to the next. */
  skin(s: Solid, lo: P3, hi: P3, cell: number, paint: (p: P3, n: P3) => Paint, soft = 0.012, middle: (z: number) => number = () => 0): this {
    const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), B = 8, at = (i: number, a: number) => lo[a] + i * cell, near = new Map<number, number>(), key = (i: number, j: number, k: number) => (i * N[1] + j) * N[2] + k, F = s.at, far = B * cell * 0.5 * 1.7321;
    const val = new Map<number, number>(), f = (i: number, j: number, k: number) => { const q = key(i, j, k); let v = val.get(q); if (v === undefined) val.set(q, (v = F(at(i, 0), at(j, 1), at(k, 2)))); return v; };
    const e = cell * 0.35, slope = (p: P3): P3 => [F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)], cells: [number, number, number][] = [];
    for (let a = 0; a < N[0] - 1; a += B) for (let b = 0; b < N[1] - 1; b += B) for (let c = 0; c < N[2] - 1; c += B) {
      s.reach = far * 2.2; const apart = Math.abs(F(at(a + B / 2, 0), at(b + B / 2, 1), at(c + B / 2, 2))) > far * 1.9; s.reach = cell * 2; if (apart) continue; // nothing of the skin is near
      for (let i = a; i < Math.min(a + B, N[0] - 1); i++) for (let j = b; j < Math.min(b + B, N[1] - 1); j++) for (let k = c; k < Math.min(c + B, N[2] - 1); k++) {
        const v = [f(i, j, k), f(i + 1, j, k), f(i, j + 1, k), f(i + 1, j + 1, k), f(i, j, k + 1), f(i + 1, j, k + 1), f(i, j + 1, k + 1), f(i + 1, j + 1, k + 1)]; let m = 0; for (const x of v) if (x < 0) m++; if (!m || m === 8) continue;
        let x = 0, y = 0, z = 0, n = 0; for (const [p, q] of EDGES) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); x += (p & 1) + t * ((q & 1) - (p & 1)); y += ((p >> 1) & 1) + t * (((q >> 1) & 1) - ((p >> 1) & 1)); z += (p >> 2) + t * ((q >> 2) - (p >> 2)); n++; }
        const p: P3 = [at(i + x / n, 0), at(j + y / n, 1), at(k + z / n, 2)]; let g: P3 = [0, 1, 0];
        for (let r = 0; r < 3; r++) { g = slope(p); const l = Math.hypot(...g) || 1, step = clamp(F(...p) / (l / (2 * e)), -cell * 0.4, cell * 0.4); g = [g[0] / l, g[1] / l, g[2] / l]; if (r < 2) for (let q = 0; q < 3; q++) p[q] -= g[q] * step; }
        near.set(key(i, j, k), this.points); cells.push([i, j, k]); this.put(p, g, paint(p, g), s.holds(p, soft), Math.abs(Math.atan2(p[0], p[1] - middle(p[2]))));
      }
    }
    // One square for each edge of the grid that the skin crosses.
    const quad = (a?: number, b?: number, c?: number, d?: number, flip?: boolean) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; if (flip) this.index.push(a, c, b, b, c, d); else this.index.push(a, b, c, b, d, c); };
    for (const [i, j, k] of cells) {
      const here = f(i, j, k) < 0, g = (a: number, b: number, c: number) => near.get(key(a, b, c));
      if (j && k && here !== f(i + 1, j, k) < 0) quad(g(i, j - 1, k - 1), g(i, j, k - 1), g(i, j - 1, k), g(i, j, k), !here);
      if (i && k && here !== f(i, j + 1, k) < 0) quad(g(i - 1, j, k - 1), g(i - 1, j, k), g(i, j, k - 1), g(i, j, k), !here);
      if (i && j && here !== f(i, j, k + 1) < 0) quad(g(i - 1, j - 1, k), g(i, j - 1, k), g(i - 1, j, k), g(i, j, k), !here);
    } return this;
  }
  /** A thin sheet, eye or tooth, given by a function of two numbers from 0 to 1. */
/** Share of the cuts that fins, eyes and teeth keep, for animals that are only ever seen small. */ coarse = 1;
  sheet(nu: number, nv: number, f: (u: number, v: number) => P3, paint: (u: number, v: number) => Paint, hold: Hold): this { nu = Math.max(3, Math.round(nu * this.coarse)); nv = Math.max(2, Math.round(nv * this.coarse));
    const base = this.points, e = 1e-3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, x = clamp(u, 2 * e, 1 - 2 * e), y = clamp(v, 2 * e, 1 - 2 * e), a = f(x + e, y), b = f(x - e, y), c = f(x, y + e), d = f(x, y - e), U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, p = f(u, v);
      this.put(p, [n[0] / l, n[1] / l, n[2] / l], paint(u, v), typeof hold === 'number' ? [[hold, 1]] : hold(p), 0);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + 1, c = a + nv + 1; this.index.push(a, b, c, b, c + 1, c); } return this;
  }
  ball(c: P3, r: P3, paint: Paint, hold: Hold, n = 14): this { return this.sheet(n, n + 4, (u, v) => { const a = u * Math.PI, q = v * Math.PI * 2; return [c[0] + Math.sin(a) * Math.cos(q) * r[0], c[1] + Math.cos(a) * r[1], c[2] + Math.sin(a) * Math.sin(q) * r[2]]; }, () => paint, hold); }
  /** A curved tooth. */
  tooth(root: P3, tip: P3, thick: number, hold: Hold): this { const v: P3 = [tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]]; return this.sheet(4, 6, (u, w) => { const a = w * Math.PI * 2, r = thick * (1 - u) ** 0.75; return [root[0] + v[0] * u + Math.cos(a) * r, root[1] + v[1] * u, root[2] + v[2] * u + Math.sin(a) * r - 0.25 * Math.abs(v[1]) * Math.sin(u * Math.PI)]; }, (u) => ({ color: [0.86 - 0.16 * (1 - u), 0.8 - 0.2 * (1 - u), 0.64 - 0.22 * (1 - u)] }), hold); }
  /** The bare numbers, for measuring: see tests/greenland.test.ts. */
  get raw(): { data: number[]; wide: number; index: number[] } { return { data: this.data, wide: WIDE, index: this.index }; }
  geometry(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.InterleavedBuffer(new Float32Array(this.data), WIDE); [['position', 3, 0], ['normal', 3, 3], ['aColor', 4, 6], ['aBones', 4, 10], ['aShare', 4, 14], ['aSkin', 4, 18]].forEach(([n, size, at]) => g.setAttribute(n as string, new THREE.InterleavedBufferAttribute(b, size as number, at as number)));
    g.setIndex(this.index); return g;
  }
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** How one animal holds itself. Each bone has a turn and a place of its own, in the frame of the animal. */
export class Stance {
  readonly hide: Hide; readonly turn: THREE.Quaternion[]; readonly at: THREE.Vector3[]; /** What the graphics card gets: three rows for every bone. */ readonly rows: Float32Array;
  readonly place = new THREE.Vector3(); readonly aim = new THREE.Quaternion(); length = 1; /** How far each bone's part of the body is puffed out to the sides, when it breathes. */ swell?: Float32Array; private m = new THREE.Matrix4(); private v = new THREE.Vector3(); private q = new THREE.Quaternion();
  constructor(hide: Hide) { this.hide = hide; this.turn = hide.bones.map(() => new THREE.Quaternion()); this.at = hide.bones.map((b) => new THREE.Vector3(...b.at)); this.rows = new Float32Array(hide.bones.length * 12); }
  /** Lets a bone follow the one that it hangs from, with a turn of its own. */
  follow(b: number, own?: THREE.Quaternion): void { const { parent, at } = this.hide.bones[b], P = this.hide.bones[parent].at; this.v.set(at[0] - P[0], at[1] - P[1], at[2] - P[2]).applyQuaternion(this.turn[parent]); this.at[b].copy(this.at[parent]).add(this.v); this.turn[b].copy(this.turn[parent]); if (own) this.turn[b].multiply(own); }
  /** Where a place on a resting animal is now, in the frame of the animal. */
  on(b: number, p: P3, to = new THREE.Vector3()): THREE.Vector3 { const a = this.hide.bones[b].at; return to.set(p[0] - a[0], p[1] - a[1], p[2] - a[2]).applyQuaternion(this.turn[b]).add(this.at[b]); }
  finish(): void {
    for (let b = 0; b < this.turn.length; b++) {
      const r = this.hide.bones[b].at, e = this.m.makeRotationFromQuaternion(this.q.copy(this.aim).multiply(this.turn[b])).elements, w = this.v.copy(this.at[b]).applyQuaternion(this.aim).multiplyScalar(this.length).add(this.place), L = this.length, t = [w.x, w.y, w.z];
      for (let i = 0; i < 3; i++) { const o = b * 12 + i * 4, x = e[i] * L * (this.swell ? this.swell[b] : 1), y = e[i + 4] * L, z = e[i + 8] * L; this.rows[o] = x; this.rows[o + 1] = y; this.rows[o + 2] = z; this.rows[o + 3] = t[i] - x * r[0] - y * r[1] - z * r[2]; }
    }
  }
  /** Where a corner of the skin is in the world, worked out as the graphics card does. */
  corner(i: number, to: P3 = [0, 0, 0]): P3 { const { data: d } = this.hide.raw, o = i * WIDE; for (let r = 0; r < 3; r++) { let s = 0; for (let k = 0; k < 4; k++) { const w = d[o + 14 + k]; if (w) { const q = d[o + 10 + k] * 12 + r * 4; s += w * (this.rows[q] * d[o] + this.rows[q + 1] * d[o + 1] + this.rows[q + 2] * d[o + 2] + this.rows[q + 3]); } } to[r] = s; } return to; }
}

const STEEP = 110; const pebbled: THREE.DataTexture[] = [];
/** Small scales of uneven size, set close like cobbles and mostly six-sided. Red: a number of its own for each; alpha: how high a place stands; green and blue: how it slopes along x and y, which keeps the relief smooth close up. It repeats without a seam. With `square` 1 they are square and in rows, and with 2 it is bare hide, in flat fields of very uneven size between soft grooves. */
export function pebbles(square = 0, size = 512, across = [22, 8, 17][square]): THREE.DataTexture {
  if (pebbled[square]) return pebbled[square]; const rows = square === 1 ? across : Math.round(across / 0.866 / 2) * 2, n = across * rows, at = new Float32Array(n * 3), rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, px = new Uint8Array(size * size * 4), cw = size / across, ch = size / rows, loose = square ? 0.95 : 0.34;
  for (let j = 0; j < rows; j++) for (let i = 0; i < across; i++) { const k = j * across + i; at[k * 3] = (i + (j % 2) * 0.5 + 0.5 + (rnd(k, 1) - 0.5) * loose) * cw; at[k * 3 + 1] = (j + 0.5 + (rnd(k, 2) - 0.5) * loose) * ch; at[k * 3 + 2] = rnd(k, 3); }
  if (square === 1) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = Math.floor(x / cw), j = (y / ch + (i % 2) * 0.5) % rows, u = x / cw - i, v = j - Math.floor(j), k = Math.floor(j) * across + i, e = Math.min(smooth(0, 0.16, u), smooth(1, 0.9, u), smooth(0, 0.12, v), smooth(1, 0.88, v)), o = (y * size + x) * 4; px[o] = rnd(k, 3) * 255; px[o + 3] = 255 * (0.1 + e * (0.5 + 0.28 * u + 0.1 * rnd(k, 4))); }
  else for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const j0 = Math.floor(y / ch), i0 = Math.floor(x / cw); let a = 1e9, b = 1e9, who = 0; for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) { const J = (j + rows) % rows, I = (i + across) % across, k = J * across + I, dx = at[k * 3] + (i - I) * cw - x, dy = (at[k * 3 + 1] + (j - J) * ch - y) * 1.0, d = Math.hypot(dx, dy) - at[k * 3 + 2] * cw * 0.12; if (d < a) { b = a; a = d; who = k; } else if (d < b) b = d; }
    const edge = clamp((b - a) / (cw * 0.62)), T = (Math.PI * 2) / size, fold = 0.5 + 0.5 * Math.sin(y * T * 9 + 2.2 * Math.sin(x * T * 3) + 1.1 * Math.sin(x * T * 7 + y * T * 4)), dome = square ? 0.34 + 0.5 * smooth(0, 0.42, edge) + 0.16 * fold : Math.sqrt(1 - (1 - clamp(edge * 1.5)) ** 2), o = (y * size + x) * 4; px[o] = at[who * 3 + 2] * 255; px[o + 3] = 255 * (0.12 + 0.88 * dome * (0.72 + 0.28 * at[who * 3 + 2]));
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const h = (i: number, j: number) => px[(((y + j + size) % size) * size + ((x + i + size) % size)) * 4 + 3] / 255, o = (y * size + x) * 4; px[o + 1] = 127.5 + 127.5 * clamp(((h(1, 0) - h(-1, 0)) * size) / 2 / STEEP, -1, 1); px[o + 2] = 127.5 + 127.5 * clamp(((h(0, 1) - h(0, -1)) * size) / 2 / STEEP, -1, 1); }
  const t = (pebbled[square] = new THREE.DataTexture(px, size, size, THREE.RGBAFormat)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export interface Coat { /** Uneven scales set like cobbles, this many patches of them along one length; where a place's `scales` go above 2, square ones in rows across it, as under a belly. */ plates?: number; /** Bare hide in folds and uneven fields, this many patches of them along one length; smooth close up, where `hide` alone breaks into dots. */ leather?: number; /** How grey it goes when its skin is dry; 0.65 when nothing is said. */ dust?: number; /** How much its outline catches the light, to part it from murky water. */ rim?: number; /** Light of its own, so that it can be made out in deep shade. */ lift?: number; /** Scales along one length of the body. */ scales?: number; /** How strongly bare hide is creased, 0 to 1. */ hide?: number; /** It goes into water: below `Herd.line` it is dark and wet. */ wades?: boolean; roughness?: number; /** Size and strength of the blotches. */ blotch?: [number, number] }
/** Any number of one kind, in one draw call. */
export class Herd {
  /** On the light setting the grain of the skin is laid on once, at a slant, instead of from three sides. */ static light = false; /** How high the water stands, for coats that wade. */ static readonly line = uniform(-1e9);
  readonly mesh: THREE.Mesh; readonly count: number; private data: Float32Array; private wide: number; private map: THREE.DataTexture; private shape: THREE.InstancedBufferGeometry; private slot: Int32Array; private who: Int32Array; private used = 0; /** Nobody can see one that is farther off than this. */ far = 2600;
  /** One closer to the lens than this share of its length is not drawn. */ room = 0.16; /** The player's own animal is drawn wherever it is. */ own = false;
  constructor(hide: Hide, count: number, coat: Coat = {}) {
    this.count = count; const n = hide.bones.length, W = (this.wide = n * 3 + 1), g = hide.geometry(); this.shape = g; g.instanceCount = 1; this.slot = new Int32Array(count).fill(-1); this.who = new Int32Array(count); this.data = new Float32Array(W * count * 4);
    const map = (this.map = new THREE.DataTexture(this.data, W, count, THREE.RGBAFormat, THREE.FloatType)); map.minFilter = map.magFilter = THREE.NearestFilter; map.generateMipmaps = false; map.needsUpdate = true;
    const a = (name: string, t: string) => attribute(name, t as 'vec4') as any, row = int(instanceIndex as any), at = (x: any) => textureLoad(map, (ivec2 as any)(x, row)) as any, bones = a('aBones', 'vec4'), share = a('aShare', 'vec4');
    const blend = (r: number) => (['x', 'y', 'z', 'w'] as const).map((k) => at(int(bones[k].add(0.5)).mul(3).add(r)).mul(share[k])).reduce((p, q) => p.add(q)), R = [0, 1, 2].map((r) => (blend(r) as any).toVar()), p = a('position', 'vec3'), q = (vec4 as any)(p, 1), N = a('normal', 'vec3');
    const state = varying(at(int(n * 3))) as any, wet = state.x, seed = state.z, m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }); m.positionNode = (vec3 as any)(R[0].dot(q), R[1].dot(q), R[2].dot(q));
    const facing = (varying((cameraViewMatrix as any).mul((vec4 as any)(R[0].xyz.dot(N), R[1].xyz.dot(N), R[2].xyz.dot(N), 0)).xyz) as any).normalize(), lit = facing.mul(facing.dot(positionViewDirection).greaterThanEqual(0).select(float(1), float(-1)));
    const paint = varying(a('aColor', 'vec4')) as any, skin = varying(a('aSkin', 'vec4')) as any, here = varying(p) as any, side = (varying(N) as any).abs(), dark = smoothstep(0.075, 0.035, paint.xyz.dot(vec3(0.33))), tex = cuticleTexture(512);
    // The grain is laid on from the side, from above and from the front, whichever a place faces most.
    const up = smoothstep(0.35, 0.65, side.y.div(side.x.add(side.y).add(side.z).max(1e-3))), ahead = smoothstep(0.45, 0.6, side.z.div(side.x.add(side.y).add(side.z).max(1e-3))), slant = (vec2 as any)(here.z.add(here.y.mul(0.35)), here.y.add(here.x).mul(0.8)), laid = (k: number, by: any) => Herd.light ? texture(tex, slant.mul(k).add(by)) as any : mix(mix(texture(tex, here.zy.mul(k).add(by)) as any, texture(tex, here.xz.mul(k).add(by)) as any, up), texture(tex, here.xy.mul(k).add(by)) as any, ahead) as any, grain = laid(5, seed), fine = laid(17, 0);
    // Rows of round scales, each lying over the one behind it.
    const S = coat.scales ?? 60, bare = coat.leather && !coat.plates ? coat.leather : 0, set = coat.plates ?? coat.leather, s = (vec2 as any)(skin.x.mul(S), skin.y.mul(S * 0.075)), line = s.x.floor(), cx = s.x.fract(), cy = s.y.add(line.mul(0.5)).fract().sub(0.5), far = (vec2 as any)(cx, cy.mul(1.25)).length().div(0.8), over = smoothstep(1, 0.93, far), tile = mix(float(0.1), far.mul(0.5).add(0.45), over), seam = smoothstep(0.75, 0.98, far).mul(smoothstep(1.16, 1, far)), odd0 = sin(line.mul(12.9).add(s.y.add(line.mul(0.5)).floor().mul(78.2))).mul(0.5).add(0.5);
    // Cobbled scales on the back and limbs, and rows of square ones below.
    const soft = set ? here.add(sin(here.zxy.mul(17).add(1)).mul(0.02)) as any : here; // stretched here and drawn together there, so that the scales differ in size
    const tiles = (k = 0) => pebbles(bare && !k ? 2 : k), [pz, py0, pf] = set ? (Herd.light ? [texture(tiles(), (vec2 as any)(soft.z.add(soft.y.mul(0.35)), soft.y.add(soft.x).mul(0.8)).mul(set)) as any, null, null] : [texture(tiles(), soft.zy.mul(set)) as any, texture(tiles(), soft.xz.mul(set)) as any, texture(tiles(), soft.xy.mul(set)) as any]) : [null, null, null];
    const cob = set ? (Herd.light ? pz : mix(mix(pz, py0, up), pf, ahead)) : null, lean = (t: any) => t.gb.sub(0.5).mul(2 * STEEP * (set ?? 1)) as any, hill = set ? (() => { const a = lean(pz); if (Herd.light) return (vec3 as any)(a.y.mul(0.8), a.x.mul(0.35).add(a.y.mul(0.8)), a.x); const b = lean(py0), c = lean(pf); return mix(mix((vec3 as any)(0, a.y, a.x), (vec3 as any)(b.x, 0, b.y), up), (vec3 as any)(c.x, c.y, 0), ahead); })() as any : null, under = set ? smoothstep(1.1, 1.8, skin.z) as any : null, flatly = bare ? skin.z.min(1).max(skin.w.max(0).oneMinus().mul(0.75)) as any : set ? skin.z.min(1) as any : skin.z;
    const at2 = (vec2 as any)(skin.x.mul(S / 8), skin.y.mul((S * 0.075) / 8)), row2 = set ? texture(tiles(1), at2) as any : null, steps = set ? lean(row2).div(set) : null, high0 = set ? float(0) as any : tile, gap = set ? smoothstep(0.5, 0.15, mix(cob.a, row2.a, under)) as any : seam, odd = set ? mix(cob.r, row2.r, under) as any : odd0;
    // A skull is pitted like the bottom of a thimble, with ridges in between.
    const pitted = smoothstep(0.6, 0.2, laid(11, 0.37).a) as any;
    // Bare hide: a net of fine creases, and longer folds that run round the body and the limbs.
    const worn = bare ? 0 : (coat.hide ?? 0), vein = (v: any, w: number) => smoothstep(w, 0, v.sub(0.5).abs()) as any, folds = worn ? (vein(sin(here.z.mul(88).add(here.y.mul(21)).add(grain.a.mul(7))).mul(0.5).add(0.5), 0.13).mul(smoothstep(0.42, 0.62, laid(2.3, 0.6).a)) as any) : float(0), crease = worn ? (vein(grain.a, 0.05).mul(0.6).add(vein(fine.a, 0.05).mul(0.22)).max(folds).mul(worn) as any) : float(0);
    const pit = skin.w.max(0), smoothed = skin.w.min(0).add(1).mul(pit.mul(-0.6).add(1)), high = grain.a.mul(0.2).add(fine.a.mul(0.05)).mul(smoothed).add(high0.mul(flatly).mul(set ? 0.42 : 0.5)).sub(pitted.mul(pit).mul(0.05)).sub(crease.mul(0.3)).mul(paint.w.mul(0.6).oneMinus()).mul(dark.oneMinus()), size = varying(at(int(n * 3)).y) as any;
    const px = dFdx(positionView), py = dFdy(positionView), r1 = py.cross(lit), r2 = lit.cross(px), det = px.dot(r1), steep = px.length().max(py.length()).mul(0.55), calm = smoothstep(0.55, 0.12, px.length().max(py.length()).mul(S).div(size.max(1e-3))), /* scales smaller than a point would only glitter */ rise = (d: any) => d.mul(size.mul(0.0075)).mul(calm.mul(0.85).add(0.15)).clamp(steep.negate(), steep), cobbled = (v: any, w: any) => (set ? mix(hill.dot(v), steps.dot(w), under).mul(flatly).mul(0.42).mul(dark.oneMinus()) : float(0)), bump = r1.mul(rise(dFdx(high).add(cobbled(dFdx(soft), dFdx(at2))))).add(r2.mul(rise(dFdy(high).add(cobbled(dFdy(soft), dFdy(at2)))))).mul(det.sign()); // no slope steeper than this, or the edges of scales glitter
    m.normalNode = lit.mul(det.abs()).sub(bump).normalize();
    const [span, strong] = coat.blotch ?? [16, 0.3], w = here.mul(span).add(seed.mul(30)), cloud = sin(w.x.mul(1.7).add(sin(w.z.mul(1.3)).mul(1.6))).mul(sin(w.z.mul(1.9).add(sin(w.y.mul(1.7)).mul(1.5)))).add(sin(w.z.mul(4.1).add(w.x.mul(3.3))).mul(sin(w.x.mul(4.7).sub(w.y.mul(3)))).mul(0.5));
    const col = paint.xyz.pow(1.2).mul(cloud.mul(strong).add(1)).mul(mix(float(1), grain.a.mul(0.5).add(0.74).mul(hollow(fine.b, 0.45)), smoothed)).mul(crease.mul(-0.42).add(1)).mul(mix(float(1), odd.mul(set ? 0.24 : 0.28).add(set ? 0.9 : 0.88).mul(gap.mul(set ? 0.42 : 0.6).oneMinus()), flatly)).mul(mix(float(1), pitted.mul(-0.4).add(1.12), pit)).mul(seed.sub(0.5).mul(0.24).add(1)), colour = mix(col, paint.xyz.pow(1.2), dark) as any;
    const rim = float(1).sub(lit.dot(positionViewDirection).abs()).pow(2) as any, through = smoothstep(0.15, -0.75, (cameraViewMatrix as any).mul(vec4(0, 1, 0, 0)).xyz.dot(positionViewDirection)).mul(paint.w).mul(0.42);
    // In air a wet skin shines; as it dries it goes dull and pale. `wet` is 0 under water, 1 just out of it and above 1 when it has dried.
    const shine = smoothstep(0, 0.4, wet).mul(smoothstep(2, 1.2, wet)), dry = smoothstep(1.1, 2, wet), rough = float(coat.roughness ?? 0.46).sub(grain.a.mul(0.08)).add(0.17).add(skin.w.min(0).mul(0.2));
    m.roughnessNode = mix(mix(rough, rough.mul(0.85), shine).add(dry.mul(0.35)).min(1), float(0.08), dark); m.iorNode = mix(mix(float(SOFT), float(1.42), smoothstep(0, 0.4, wet)), float(EYE), dark);
    const soaked = (coat.wades ? (size as any).mul(0.05).add(Herd.line as any).sub((positionWorld as any).y).add(grain.a.sub(0.5).mul(size.mul(0.03))).div(size.mul(0.03).max(1e-3)).clamp(0, 1) : float(0)) as any, edge = (coat.wades ? smoothstep(size.mul(0.006), 0, (positionWorld as any).y.sub(Herd.line as any).sub(size.mul(0.003)).abs()) : float(0)) as any; if (coat.wades) m.roughnessNode = mix(m.roughnessNode as any, float(0.2), soaked.mul(dark.oneMinus())) as any;
    const last = mix(colour, colour.mul(0.55).add(colour.dot(vec3(0.33)).mul(0.62).add(0.045)), dry.mul(coat.dust ?? 0.65)) as any; m.colorNode = (vec4 as any)(coat.wades ? mix(last.mul(soaked.mul(-0.55).add(1)), vec3(0.55, 0.5, 0.4), edge.mul(0.55)) : last, 1); m.emissiveNode = last.mul(rim.mul(mix(float(coat.rim ?? 0.1), float(0.45), paint.w)).add(mix(float(0.015 + (coat.lift ?? 0)), float(0.14), paint.w)).add(through));
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  /** Shows one animal as it is held now. `wet`: 0 under water, 1 just out of it, 2 dried out. */
  show(i: number, s: Stance, wet = 0): void {
    s.finish(); const p = s.place, e = Flock.eye; watch.see?.(this as never, i, { x: p.x, y: p.y, z: p.z, length: s.length, yaw: Math.atan2(2 * (s.aim.w * s.aim.y + s.aim.x * s.aim.z), 1 - 2 * (s.aim.x ** 2 + s.aim.y ** 2)), pitch: 0, phase: NaN, effort: 0, act: 0, bend: 0, roll: 0 });
    const away = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z); if (away < s.length * this.room || (!this.own && ((away > Math.min(this.far, s.length * 260) && e.x < 1e5) || (e.x < 1e5 && sight.judge(p.x, p.y, p.z, s.length, 1.3) < 0)))) { this.hide(i); return; } // neither it nor its shadow is in view, with room for a turn of the head
    let at = this.slot[i]; if (at < 0) { at = this.slot[i] = this.used++; this.who[at] = i; this.shape.instanceCount = this.used; } const o = at * this.wide * 4, end = o + (this.wide - 1) * 4;
    this.data.set(s.rows, o); this.data[end] = wet; this.data[end + 1] = s.length; this.data[end + 2] = (i * 0.37 + 0.13) % 1; this.map.needsUpdate = true;
  }
  /** The rows of those that are drawn lie side by side, so that nothing is worked out for the others: the last one moves into the gap. */
  hide(i: number): void {
    const at = this.slot[i], W = this.wide * 4; if (at < 0) return; const last = --this.used; if (at !== last) { this.data.copyWithin(at * W, last * W, (last + 1) * W); this.slot[(this.who[at] = this.who[last])] = at; } this.slot[i] = -1; this.data.fill(0, last * W, (last + 1) * W); this.shape.instanceCount = Math.max(1, this.used); this.map.needsUpdate = true;
  }
}
