import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { shaped } from '../world/garden.ts';
import { seedfern } from '../world/joggins-flora.ts';
import { floorAt, pause } from './glimpse.ts';

/**
 * The first seeds, close up, in the film that leads to the Carboniferous. The plant follows Elkinsia polymorpha from West Virginia, one of the oldest seed plants: forking fronds, some of them bare, with many small cups
 * at their tips that held the seeds (Serbet and Rothwell 1992, doi.org/10.1086/297083). Its height, its colours, how the seeds came loose and how the young plant looked are our guess. One unit is about a centimetre here.
 */
const TAU = Math.PI * 2, WOOD: P3 = [0.24, 0.2, 0.09], GREEN: P3 = [0.2, 0.28, 0.08], CUP: P3 = [0.36, 0.42, 0.15], TIP: P3 = [0.58, 0.5, 0.24], NUT: P3 = [0.27, 0.13, 0.05], mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** One cup, mouth down and about one unit long: eight slim lobes round a hollow. */
function cup(k: Kit): Kit {
  k.tube([[0, 0.5, 0], [0, 0.1, 0]], () => 0.05, { color: WOOD }, 3, 6); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, s = Math.sin(a), c = Math.cos(a), at = (t: number): P3 => { const r = 0.05 + 0.36 * Math.sin(t * 2.1) ** 0.8 + (i % 2 ? 0.05 : 0) * t; return [s * r, 0.12 - 0.98 * t, c * r]; }; k.tube([at(0.02), at(0.25), at(0.5), at(0.75), at(1)], (t) => 0.072 * Math.sqrt(Math.max(0.02, 1 - t ** 3)) * (0.75 + 0.4 * Math.sin(t * 3)), { color: (t, v) => mix3(mix3(WOOD, CUP, smooth(0, 0.35, t)), TIP, smooth(0.6, 1, t) * 0.8 + 0.12 * Math.sin(v * 12)), thin: 0.35 }, 12, 8, 0.7); } return k;
}
/** One seed: longish, ribbed, with a few short lobes round its tip. */
function seed(k: Kit): Kit {
  k.body(0.4, -0.4, (t) => 0.15 * Math.sin(Math.PI * clamp(0.06 + 0.86 * t) ** 0.9) ** 0.7, (t) => 0.15 * Math.sin(Math.PI * clamp(0.06 + 0.86 * t) ** 0.9) ** 0.7, () => 0, { color: (t, v) => mix3(NUT, [0.5, 0.31, 0.13], 0.5 * Math.max(0, Math.cos(v * TAU * 4)) + 0.25 * t) }, 16, 24);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, s = Math.sin(a), c = Math.cos(a); k.tube([[s * 0.05, c * 0.05, -0.36], [s * 0.085, c * 0.085, -0.43], [s * 0.12, c * 0.12, -0.47]], (t) => 0.03 * (1.1 - t), { color: [0.42, 0.26, 0.11] }, 5, 5); } return k;
}
interface Falling { cup: number; slot: number; at: number; to: [number, number]; turn: number }
export class FirstSeeds {
  readonly parts: THREE.Object3D[] = []; private cups: THREE.InstancedMesh; private seeds: THREE.InstancedMesh; private hang: { p: THREE.Vector3; turn: number; lean: number }[] = []; private falls: Falling[] = []; private o = new THREE.Object3D(); private branch: THREE.Mesh; private young: THREE.InstancedMesh; private back: { mesh: THREE.InstancedMesh; list: { x: number; z: number; size: number; turn: number }[] }[] = [];
  /** Where the young plant comes up, near the lens. */ private readonly bed: [number, number] = [1.2, 12];
  constructor(high: boolean) {
    const K = () => new Kit(high ? 1 : 0.55), leaf = new THREE.MeshStandardNodeMaterial({ roughness: 0.66, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; leaf.colorNode = vec4(tint.mul(1.1), 1); leaf.emissiveNode = tint.mul(0.16); const r = rng(83), F = floorAt(-9, 6);
    const put = (g: THREE.BufferGeometry, n: number) => { const m = new THREE.InstancedMesh(g, leaf, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.parts.push(m); return m; };
    // The bare frond, which forks again and again. A cup hangs from every tip.
    const k = K(), grow = (p: P3, dir: P3, long: number, thick: number, deep: number): void => { const droop = 0.05 * (4 - deep), mid: P3 = [p[0] + dir[0] * long * 0.5, p[1] + dir[1] * long * 0.5 + long * 0.04, p[2] + dir[2] * long * 0.5], end: P3 = [p[0] + dir[0] * long, p[1] + dir[1] * long - droop * long, p[2] + dir[2] * long]; k.tube([p, mid, end], (t) => thick * (1 - 0.3 * t), { color: (t, v) => mix3(WOOD, GREEN, 0.3 + 0.16 * deep * 0.5 + 0.2 * Math.sin(v * 9 + t * 4)) }, 8, high ? 9 : 6);
      if (deep >= 4) { this.hang.push({ p: new THREE.Vector3(end[0], end[1] - 0.45, end[2]), turn: r() * TAU, lean: (r() - 0.5) * 0.5 }); return; } for (const s of [-1, 1]) { const a = (0.34 + 0.16 * r()) * s, b = (r() - 0.5) * 1.1 + s * 0.28, x = dir[0] * Math.cos(a) - dir[1] * Math.sin(a), y = dir[0] * Math.sin(a) + dir[1] * Math.cos(a) - 0.06, z = dir[2] + b * 0.55, n = Math.hypot(x, y, z); grow(end, [x / n, y / n, z / n], long * 0.72, thick * 0.7, deep + 1); } };
    k.tube([[-9, F - 1, 6], [-9.3, F + 5, 6.2], [-8.4, F + 9, 6.6], [-6.6, F + 11, 7]], (t) => 0.5 - 0.22 * t, { color: (t, v) => mix3(WOOD, GREEN, 0.25 + 0.3 * t + 0.12 * Math.sin(v * 14)) }, 20, 12); grow([-6.6, F + 11, 7], [0.95, 0.12, 0.16], 3.6, 0.26, 0);
    this.branch = new THREE.Mesh(shaped(k), leaf); this.branch.castShadow = this.branch.receiveShadow = true; this.branch.frustumCulled = false; this.parts.push(this.branch); this.cups = put(shaped(cup(K())), this.hang.length); this.seeds = put(shaped(seed(K())), this.hang.length * 2); this.young = put(shaped(seedfern(K(), 9, 5)), 1);
    this.hang.forEach((_, i) => { for (let j = 0; j < 2; j++) this.falls.push({ cup: i, slot: j, at: 4 + 10 * r(), to: [3 + 9 * r(), 4 + 12 * r()], turn: r() * TAU }); }); this.falls[0].at = 5; this.falls[0].to = this.bed;
    for (let f = 0; f < 2; f++) { const list: { x: number; z: number; size: number; turn: number }[] = f ? [{ x: -9.4, z: 5.4, size: 9, turn: 1 }] : [{ x: 13, z: -3, size: 13, turn: 2 }]; for (let i = 0; i < (high ? 34 : 18); i++) { const x = (r() - 0.5) * 110, z = -4 - r() * 80; if (Math.abs(x - 2) > 5 || z < -22) list.push({ x, z, size: 8 + 10 * r(), turn: r() * TAU }); } this.back.push({ mesh: put(shaped(seedfern(K(), f + 2)), list.length), list }); }
  }
  static async make(high: boolean): Promise<FirstSeeds> { await pause(); const s = new FirstSeeds(high); await pause(); return s; }
  /** `t` in seconds. The cups swing in the wind, the seeds come loose one by one, and one of them grows. */
  set(t: number, clock: number): void {
    const { o } = this, gust = 0.05 * Math.sin(clock * 0.9) + 0.03 * Math.sin(clock * 2.1 + 1), where = new THREE.Vector3(), place = (i: number): void => { const h = this.hang[i]; where.copy(h.p); where.y += gust * 0.9 * ((h.p.x + 7) / 10); where.z += gust * 0.5; o.position.copy(where); o.rotation.set(h.lean + gust * 2 + 0.05 * Math.sin(clock * 2.6 + i), h.turn, h.lean * 0.5 + 0.06 * Math.sin(clock * 1.9 + i * 2)); };
    this.hang.forEach((_, i) => { place(i); o.scale.setScalar(1); o.updateMatrix(); this.cups.setMatrixAt(i, o.matrix); }); this.cups.instanceMatrix.needsUpdate = true;
    this.falls.forEach((f, n) => {
      const since = t - f.at; place(f.cup); const x0 = where.x + (f.slot ? 0.13 : -0.13), y0 = where.y - 0.42, z0 = where.z; o.scale.setScalar(0.95);
      if (since <= 0) { o.position.set(x0, y0 - 0.16 * smooth(-1.5, 0, since), z0); o.rotation.set(Math.PI / 2 + 0.1 * Math.sin(clock + n), 0, f.turn); } else { const ground = floorAt(f.to[0], f.to[1]) + 0.1, long = 1.7 + 0.16 * (y0 - ground), q = Math.min(1, since / long), e = q ** 1.5; o.position.set(lerp(x0, f.to[0], q ** 1.25) + 0.25 * Math.sin(since * 5) * (1 - q), lerp(y0, ground, e), lerp(z0, f.to[1], q ** 1.25)); const roll = Math.min(since, long); o.rotation.set(Math.PI / 2 + roll * 3.1 * (q < 1 ? 1 : 1) + (Math.PI * Math.ceil((long * 3.1) / Math.PI) - long * 3.1 - Math.PI / 2) * smooth(0.7, 1, q), f.turn, 0, 'YXZ'); }
      o.updateMatrix(); this.seeds.setMatrixAt(n, o.matrix);
    }); this.seeds.instanceMatrix.needsUpdate = true;
    const [x, z] = this.bed, up = 1.9 * smooth(10, 16.5, t) ** 1.3; o.position.set(x, floorAt(x, z) + 0.02, z); o.rotation.set(gust, 0.6, gust * 0.6); o.scale.setScalar(Math.max(1e-4, up)); o.updateMatrix(); this.young.setMatrixAt(0, o.matrix); this.young.instanceMatrix.needsUpdate = true; this.branch.position.set(0, gust * 0.4, gust * 0.5);
    for (const { mesh, list } of this.back) { list.forEach((p, i) => { o.position.set(p.x, floorAt(p.x, p.z) - 0.2, p.z); o.rotation.set(gust * 0.5, p.turn, gust * 0.4, 'YXZ'); o.scale.setScalar(p.size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
  }
  /** The lens: first at the cups, then down with the seeds to the one that grows. */
  look(t: number, part: number, at: THREE.Vector3, to: THREE.Vector3): number { const [x, z] = this.bed, y = floorAt(x, z), F = floorAt(-9, 6), low = smooth(5.5, 11, t); at.set(lerp(3.5, 2.6, part), lerp(F + 8.6, y + 2.6, low) - floorAt(3, 21) * 0.5, lerp(20.5, 19.5, low)); to.set(lerp(-0.4, x, low), lerp(F + 9.6, y + 1.5, low), lerp(8, z, low)); return at.distanceTo(to); }
}
