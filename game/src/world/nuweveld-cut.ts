import * as THREE from 'three/webgpu';
import { attribute, positionWorld, texture, uniform, vec4 } from 'three/tsl';
import { clamp, damp, lerp, noise2, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import type { Burrow, Node } from '../game/burrow.ts';
import { ground, lumps, TREES } from '../game/leeukloof.ts';
import { shaped } from './garden.ts';
import type { Terrain } from './terrain.ts';
import { mudTexture } from './textures.ts';

/** Where the ground is cut open, and how far out. Whatever stands on top of it there is not drawn. */
export const CUT = { at: uniform(new THREE.Vector2()), r: uniform(0), /** How much water runs along the floor of the tunnel, and the clock of that water. */ wet: uniform(0), t: uniform(0), /** How far from the door it runs. */ end: uniform(400), /** How far from the door the silt of the last flood has come. */ silt: uniform(-60), /** How much light of its own the cut gives, so that one sees at night. */ glow: uniform(0.13) };
/** What the material of the ground reads in the cut: how far from the middle of the tunnel a place is, in widths of the tunnel (red, in quarters), and how much daylight falls in at the door (green), and how far from the door it is, in steps of 4 m (blue). One point for each cell of the fine ground, 128 to a side, and then over again. */
export const CELL = 640 / 512; const M = 128, MAP = new Uint8Array(M * M * 4).fill(255); export const INSIDE = new THREE.DataTexture(MAP, M, M, THREE.RGBAFormat); INSIDE.wrapS = INSIDE.wrapT = THREE.RepeatWrapping; INSIDE.magFilter = INSIDE.minFilter = THREE.LinearFilter; INSIDE.needsUpdate = true;
/** Where to read it. */ export const inside = (p: any): any => texture(INSIDE, p.div(CELL * M).add(0.5 / M));
/** Leaves a thing out where the ground under it is cut open. */
export function onTop<T extends THREE.MeshStandardNodeMaterial>(m: T, leave = 0.96): T { const out = (positionWorld as any).xz.sub(CUT.at).length().greaterThan((CUT.r as any).mul(leave)) as any, was = m.maskNode as any; m.maskNode = was ? was.and(out) : out; return m; }
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** A lump of lime that grew round roots in the dry season: pale, knobbly and as hard as brick. One unit to each side. */
function nodule(k: Kit, seed: number): Kit { const p = seed * 2.3, n = k.detail < 0.6 ? 16 : 26; return k.surface(n, n + 4, (u, v) => { const a = u * Math.PI, b = v * TAU, x = Math.sin(a) * Math.cos(b), y = Math.cos(a), z = Math.sin(a) * Math.sin(b), q = 1 + 0.13 * Math.sin(x * 4 + p) * Math.cos(z * 3.6 + p) + 0.08 * Math.sin(y * 9 + x * 7 + p) + 0.05 * Math.sin(z * 15 + y * 11); return [x * q, y * q * 0.84, z * q]; }, { color: (u, v) => mix3([0.3, 0.24, 0.17], [0.62, 0.55, 0.42], 0.5 + 0.5 * Math.sin(u * 13 + Math.sin(v * TAU) * 3 + p)) }); }
/** Roots of Glossopteris run far out under the ground. They are jointed like a backbone, with a groove on each side: long known by a name of their own, Vertebraria. One unit long. */
function rootwork(k: Kit, seed: number): Kit {
  const r = rng(seed * 61 + 5), few = k.detail < 0.6, run = (x: number, z: number, a: number, long: number, thick: number, y: number, deep: number): void => { const bend = (r() - 0.5) * 1.3, at = (t: number): P3 => { const b = a + bend * t; return [x + Math.sin(b) * long * t, y - deep * t ** 0.8 + 0.01 * Math.sin(t * 11 + a), z + Math.cos(b) * long * t]; }, joints = Math.round(long * 34); k.tube([at(0), at(0.2), at(0.4), at(0.6), at(0.8), at(1)], (t) => thick * (1 - 0.72 * t) * (1 + 0.16 * Math.cos(t * joints * TAU)), { color: (u, v = 0) => mix3(mix3([0.19, 0.115, 0.06], [0.42, 0.29, 0.17], 0.5 + 0.5 * Math.sin(v * TAU * 2)), [0.09, 0.05, 0.028], 0.6 * Math.max(0, -Math.cos(u * joints * TAU)) ** 6) }, few ? 12 : Math.min(90, joints * 3), few ? 5 : 8); if (long > 0.3) for (let i = 0; i < (few ? 2 : 4); i++) { const c = at(0.25 + 0.2 * i); run(c[0], c[2], a + bend * 0.4 + (i % 2 ? 0.9 : -0.9), long * (0.34 - 0.04 * i), thick * 0.42, c[1], 0.03); } };
  for (let i = 0; i < 7; i++) run(0, 0, (i / 7) * TAU + r() * 0.5, 0.62 + 0.38 * r(), 0.03 + 0.012 * r(), 0, 0.2 + 0.08 * r()); k.tube([[0, 0.12, 0], [0, 0, 0], [0, -0.14, 0]], (t) => 0.1 * (1 - 0.6 * t), { color: [0.2, 0.13, 0.075] }, 8, few ? 7 : 12); return k;
}

/** Opens the ground over the burrow that the player is in, so that one sees into it from above: the way it runs, what is in front, and the roots between. */
export class Cut {
  readonly root = new THREE.Group(); /** How far open it is: 0 to 1. */ open = 0; private stones: THREE.InstancedMesh; private roots: THREE.InstancedMesh; private old = { x: 1e9, z: 0, rev: -1, open: -1, wide: 0 }; private terrain: Terrain; private den: Burrow | null = null; /** How far from the door the silt has come, in cm. */ silt = -60; private near: { a: Node; b: Node }[] = [];
  constructor(terrain: Terrain, low: boolean) {
    this.terrain = terrain; const tint = (attribute('tint', 'vec4') as any).xyz, P = positionWorld as any, grain = texture(mudTexture(256), P.xz.add(P.y.mul(0.8)).div(9)) as any, lime = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 }), rind = new THREE.MeshStandardNodeMaterial({ roughness: 0.84 }); lime.colorNode = vec4(tint.mul(grain.a.mul(0.9).add(0.45)), 1); lime.emissiveNode = tint.mul(0.07); rind.colorNode = vec4(tint.mul(grain.a.mul(1.1).add(0.5)), 1); rind.emissiveNode = tint.mul(0.06);
    this.stones = new THREE.InstancedMesh(shaped(nodule(new Kit(low ? 0.5 : 1), 1)), lime, 60); this.roots = new THREE.InstancedMesh(shaped(rootwork(new Kit(low ? 0.5 : 1), 2)), rind, 6); for (const m of [this.stones, this.roots]) { m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !low; m.count = 0; this.root.add(m); }
  }
  /** How high the walls of a tunnel stand in the cut. */ private wall(r: number): number { return r * 1.12; }
  /** The height at which the ground is cut at this place: level with the top of the tunnel's wall, and down into the tunnel itself. */
  private readonly shape = (x: number, z: number, h: number): number => {
    const o = this.old, d = Math.hypot(x - o.x, z - o.z) / o.wide; if (d >= 1) return h; let off = 1e9, r = 1, run = 0, deep = 0, thick = 0, sum = 0, room = -1e9; for (const { a, b } of this.near) { const u = b.x - a.x, v = b.z - a.z, t = clamp(((x - a.x) * u + (z - a.z) * v) / (u * u + v * v || 1e-6)), e = Math.hypot(x - a.x - u * t, z - a.z - v * t), q = lerp(a.r, b.r, t), y = lerp(a.deep, b.deep, t), w = 1 / (4 + e * e) ** 2; deep += y * w; thick += q * w; sum += w; if (q - e > room) { room = q - e; off = e; r = q; run = lerp(a.run, b.run, t); } }
    deep /= sum; const e = off / r, k = 4 * ((Math.round(z / CELL) & (M - 1)) * M + (Math.round(x / CELL) & (M - 1))); MAP[k] = 255 * Math.min(1, e / 4); MAP[k + 1] = 255 * Math.exp(-run / 26); MAP[k + 2] = (255 * Math.min(400, run)) / 400; const W = this.wall(thick / sum), hollow = e < 1 ? W * (0.1 * e * e + 0.9 * smooth(0.62, 1, e) ** 1.5) : W, rough = e > 1 ? 0.5 * (noise2(x * 0.5, z * 0.5, 3) - 0.5) + 3.4 * smooth(1, 2.6, e) * (noise2(x * 0.085, z * 0.085, 7) - 0.5) : 0.1 * Math.sin(x * 2.1) * Math.sin(z * 1.9);
    // Silt runs in from the door, and lies on the floor up to the roof behind its front.
    const full = smooth(44, 0, run - this.silt), bed = Math.max(hollow, W * 0.94 * full * (0.9 + 0.1 * noise2(x * 0.16, z * 0.16, 5)));
    return lerp(h, Math.min(h, h - deep + (e < 1 ? bed : hollow) + rough), smooth(1, 0.74, d) * o.open);
  };
  update(dt: number, den: Burrow | null, me: { x: number; z: number; L: number }, fast = false): void {
    const o = this.old; CUT.silt.value = this.silt; if (den) this.den = den; const want = den ? 1 : 0; this.open = fast ? want : damp(this.open, want, want ? 5 : 7, dt); if (Math.abs(this.open - want) < 0.015) this.open = want; const b = this.den; if (!b || this.open === 0) { if (o.open !== 0) { o.open = 0; this.terrain.cutaway(null); CUT.r.value = 0; this.stones.count = this.roots.count = 0; this.stones.visible = this.roots.visible = false; } return; }
    const wide = Math.min(78, Math.max(44, 20 + me.L * 1.5)), far = Math.hypot(me.x - o.x, me.z - o.z); CUT.at.value.set(o.x, o.z); CUT.r.value = wide * 0.99 * smooth(0, 0.5, this.open); if (far < 0.8 && o.rev === b.rev && o.open === this.open) return; Object.assign(o, { x: me.x, z: me.z, rev: b.rev, open: this.open, wide }); CUT.at.value.set(o.x, o.z);
    this.near = b.nodes.flatMap((n) => { const a = b.nodes[n.from]; return a && Math.hypot((a.x + n.x) / 2 - o.x, (a.z + n.z) / 2 - o.z) < wide * 1.5 + 20 ? [{ a, b: n }] : []; }); if (!this.near.length) return; this.terrain.cutaway(this.shape, o.x, o.z, wide); INSIDE.needsUpdate = true;
    const T = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s = new THREE.Vector3(), g = this.terrain; let n = 0; for (const l of lumps(o.x, o.z, wide * 0.9)) { if (n >= 60) break; const k = l.r, p = b.at(l.x, l.z), y = ground(l.x, l.z) - p.deep + this.wall(p.r) * 0.42 - 40 * (1 - this.open); if (p.deep < k * 0.9 + 5 || p.r - p.off > k * -0.5) continue; this.stones.setMatrixAt(n++, T.compose(at.set(l.x, y, l.z), q.setFromEuler(e.set(l.x, l.z, 0)), s.set(k, k, k))); } this.stones.count = n; this.stones.visible = n > 0; this.stones.instanceMatrix.needsUpdate = true;
    n = 0; for (const t of TREES) if (n < 6 && Math.hypot(t.x - o.x, t.z - o.z) < wide + 170) { const k = t.kind === 'young' ? 90 : 175; this.roots.setMatrixAt(n++, T.compose(at.set(t.x, g.surface(t.x, t.z) - 9, t.z), q.setFromEuler(e.set(0, t.yaw, 0)), s.setScalar(k))); } this.roots.count = n; this.roots.visible = n > 0; this.roots.instanceMatrix.needsUpdate = true;
  }
  /** After the ground has slid along, or somebody was put elsewhere. */ again(): void { this.old.rev = -1; this.old.open = -1; }
}
