import * as THREE from 'three/webgpu';
import { attribute, float, instanceIndex, mix, positionGeometry, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { mudTexture } from '../world/textures.ts';
import { Herd, Hide, Stance, type Coat } from './flesh.ts';
import type { P3 } from './kit.ts';

/** The bone that a corner of a skin hangs on most. */
export const mainBone = (h: Hide, i: number): number => { const { data, wide } = h.raw, o = i * wide; let best = 0; for (let k = 1; k < 4; k++) if (data[o + 14 + k] > data[o + 14 + best]) best = k; return Math.round(data[o + 10 + best]); };
/** Where a piece lies: how far it was moved from where it grew, and turned about its own bone. */
export interface Moved { x: number; y: number; z: number; yaw: number; roll?: number; pitch?: number }

/** Cuts a skin along its bones, and closes every cut with a rounded, dark end, so that no piece is hollow. Gives the new skin and the piece each corner belongs to. */
export function cut(hide: Hide, groups: string[][], kept: (p: P3) => boolean, own?: (p: P3, thin: number) => number | undefined): { hide: Hide; part: number[] } {
  const { data, wide, index } = hide.raw, out = new Hide(), to = out.raw, part: number[] = [], of = new Map<number, number>(), rest = groups.findIndex((g) => g.includes('*')); out.bones.push(...hide.bones); groups.forEach((g, i) => g.forEach((n) => of.set(hide.id(n), i)));
  const piece = Array.from({ length: hide.points }, (_, i) => own?.([data[i * wide], data[i * wide + 1], data[i * wide + 2]], data[i * wide + 9]) ?? of.get(mainBone(hide, i)) ?? rest), here = Array.from({ length: hide.points }, (_, i) => kept([data[i * wide], data[i * wide + 1], data[i * wide + 2]])), made = new Map<number, number>(), n = hide.points, edge = (a: number, b: number) => (a < b ? a * n + b : b * n + a), whole = new Map<number, number>();
  const copy = (i: number, k: number): number => { const id = i * groups.length + k, had = made.get(id); if (had !== undefined) return had; const at = part.length; for (let j = 0; j < wide; j++) to.data.push(data[i * wide + j]); part.push(k); made.set(id, at); return at; };
  const open = groups.map(() => new Map<number, [number, number]>()); for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]], q = t.map((x) => piece[x]), k = q[1] === q[2] ? q[1] : q[0]; for (let e = 0; e < 3; e++) { const id = edge(t[e], t[(e + 1) % 3]); whole.set(id, (whole.get(id) ?? 0) + 1); } if (k < 0 || !t.every((x) => here[x])) continue;
    to.index.push(...t.map((x) => copy(x, k))); for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], id = edge(a, b); if (!open[k].delete(id)) open[k].set(id, [a, b]); }
  }
  open.forEach((edges, k) => {
    const next = new Map<number, number>(); for (const [id, [a, b]] of edges) if (whole.get(id) === 2) next.set(a, b); // edges that were whole before the cut
    while (next.size) {
      const loop: number[] = []; let a = next.keys().next().value as number; while (next.has(a)) { loop.push(a); const b = next.get(a)!; next.delete(a); a = b; } if (loop.length < 5) continue;
      const P = (i: number) => new THREE.Vector3(data[i * wide], data[i * wide + 1], data[i * wide + 2]), c = loop.reduce((s, i) => s.add(P(i)), new THREE.Vector3()).divideScalar(loop.length), way = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(); loop.forEach((i, m) => way.add(u.copy(P(i)).sub(c).cross(v.copy(P(loop[(m + 1) % loop.length])).sub(c)))); way.normalize().negate(); const r = loop.reduce((s, i) => s + P(i).distanceTo(c), 0) / loop.length;
      const rings = [[1, 0], [0.84, 0.28], [0.62, 0.62], [0.34, 0.92], [0, 1.02]].map(([s, up]) => loop.map((i) => { const at = part.length, p = P(i).sub(c), dir = p.clone().normalize().multiplyScalar(s).addScaledVector(way, 0.3 + up * 0.7).normalize(); p.multiplyScalar(s).addScaledVector(way, up * r).add(c); for (let j = 0; j < wide; j++) to.data.push(data[i * wide + j]); const o = at * wide, f = 0.75 + 0.5 * Math.abs(Math.sin(i * 12.9)); [p.x, p.y, p.z, dir.x, dir.y, dir.z, (0.13 + 0.2 * (1 - s)) * f, (0.06 + 0.13 * (1 - s)) * f, (0.045 + 0.09 * (1 - s)) * f, 0.05].forEach((x, j) => (to.data[o + j] = x)); to.data[o + wide - 2] = to.data[o + wide - 1] = 0; part.push(k); return at; }));
      for (let q = 0; q + 1 < rings.length; q++) for (let m = 0; m < loop.length; m++) { const e = (m + 1) % loop.length, [a0, a1, b0, b1] = [rings[q][m], rings[q][e], rings[q + 1][m], rings[q + 1][e]]; to.index.push(a1, a0, b0, a1, b0, b1); }
    }
  });
  return { hide: out, part };
}

/** A body of flesh that has come apart: each piece is the skin round a few of its bones, and can lie anywhere. All of them are one draw call. */
export class Pieces {
  readonly herd: Herd; /** 0 for the colours of life, 1 for bleached bone. */ readonly pale = uniform(0); private pivots: number[]; private own: Stance[]; private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private v = new THREE.Vector3();
  /** Each group names the bones of one piece, its own bone first; `*` stands for all that are left. What no group names is gone, and so is what `kept` turns down. `own` can give a place to a piece by where it is, as for a sail. */
  constructor(whole: Hide, coat: Coat, groups: string[][], kept: (p: P3) => boolean = () => true, own?: (p: P3, thin: number) => number | undefined, /** Dried hide still clings to it, dark and torn, above this height. */ hung?: number) {
    const { hide, part } = cut(whole, groups, kept, own); this.pivots = groups.map((g) => hide.id(g[0])); this.own = groups.map(() => new Stance(hide)); this.herd = new Herd(hide, groups.length, coat); this.herd.room = 0;
    const m = this.herd.mesh.material as THREE.MeshPhysicalNodeMaterial, was = m.positionNode as any, col = m.colorNode as any; this.herd.mesh.geometry.setAttribute('aPiece', new THREE.BufferAttribute(new Float32Array(part), 1));
    m.positionNode = was.mul((attribute('aPiece', 'float') as any).sub(float(instanceIndex as any)).abs().lessThan(0.5).select(float(1), float(0))); m.colorNode = mix(col, (vec3 as any)(0.62, 0.55, 0.44).mul(col.xyz.dot(vec3(0.3, 0.5, 0.2)).mul(1.5).add(0.25)), this.pale as any) as any;
    if (hung === undefined) return; const g = positionGeometry as any, rough = texture(mudTexture(256), vec2(g.z.mul(2.3), g.y.add(g.x).mul(2.3)) as any) as any, fine = texture(mudTexture(256), vec2(g.z.mul(9), g.y.sub(g.x).mul(9)) as any) as any, worn = rough.a.mul(0.65).add(fine.a.mul(0.35)), high = smoothstep(hung, hung + 0.03, g.y);
    m.colorNode = mix(col, mix(vec3(0.075, 0.032, 0.02), vec3(0.5, 0.36, 0.23), smoothstep(0.4, 0.58, worn)).mul(fine.a.mul(0.9).add(0.5)), this.pale as any) as any; m.maskNode = worn.greaterThan((this.pale as any).mul(high).mul(0.47));
  }
  get count(): number { return this.pivots.length; }
  /** Shows piece `i` of a body held like `s`. */
  show(i: number, s: Stance, m: Moved, wet: number): void {
    const o = this.own[i], b = this.pivots[i]; for (let k = 0; k < o.turn.length; k++) { o.turn[k].copy(s.turn[k]); o.at[k].copy(s.at[k]); } o.length = s.length; o.aim.setFromEuler(this.e.set(m.pitch ?? 0, m.yaw, m.roll ?? 0)).multiply(s.aim);
    const L = s.length; this.v.copy(s.at[b]).applyQuaternion(s.aim).multiplyScalar(L); o.place.copy(s.place).add(this.v); o.place.x += m.x; o.place.y += m.y; o.place.z += m.z; o.place.sub(this.v.copy(s.at[b]).applyQuaternion(this.q.copy(o.aim)).multiplyScalar(L)); this.herd.show(i, o, wet);
  }
  /** Where the middle of that piece grew, in the world. */
  middle(i: number, s: Stance, to = new THREE.Vector3()): THREE.Vector3 { return to.copy(s.at[this.pivots[i]]).applyQuaternion(s.aim).multiplyScalar(s.length).add(s.place); }
}
const both = (n: string): string[][] => [[`${n}L0`, `${n}L1`, `${n}L2`], [`${n}R0`, `${n}R1`, `${n}R2`]];
export const APART: Record<'ichthyostega' | 'eusthenodon', string[][]> = {
  ichthyostega: [['neck'], ['jaw'], ['chest', 'loin'], ['tail2', 'hip', 'tail1', 'tail3', 'tail4', 'tail5'], ...both('arm'), ...both('leg')],
  // The skull with its jaw, and everything behind it.
  eusthenodon: [['head', 'jaw'], ['back2', '*']],
};
