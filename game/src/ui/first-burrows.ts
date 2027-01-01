import * as THREE from 'three/webgpu';
import { attribute, mx_noise_float, positionWorld, smoothstep, uniform, vec3, vec4, mix } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { crossings, wormDepth } from './sea-changes.ts';
import { Kit } from '../creature/kit.ts';
import { arborea, costata, funisia, tribrachidium, yorgia } from '../creature/nilpena.ts';
import { shaped } from '../world/garden.ts';
import { floorAt, pause } from './glimpse.ts';

interface Bed { mesh: THREE.InstancedMesh; list: { x: number; z: number; size: number; turn: number; /** When it goes, 0 to 1. */ at: number; lean: number }[]; up: boolean }
interface Worm { x: number; z: number; way: number; pace: number; seed: number; from: number; long: number }
const TAU = Math.PI * 2, BEADS = 46;
/** The two looks in the film that leads to the Cambrian: the mat with its soft animals, kind after kind of which is gone, and worms that dig the mat to pieces between the first tubes of limestone. What they rest on is in data/passages.ts. */
export class FirstBurrows {
  readonly quilts: THREE.Object3D[] = []; readonly worms: THREE.Object3D[] = []; /** How much of the floor is still under its mat. */ readonly mat = uniform(0);
  private beds: Bed[] = []; private tubes!: Bed; private heaps!: THREE.InstancedMesh; private dug: { x: number; z: number; size: number; at: number; crossed?: number }[] = []; private body!: THREE.InstancedMesh; private crew: Worm[] = []; private o = new THREE.Object3D(); private r = rng(551);
  static async make(high: boolean, ground: THREE.Mesh): Promise<FirstBurrows> {
    const s = new FirstBurrows(), K = () => new Kit(high ? 1 : 0.6), skin = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.55, clearcoat: 0.25, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; skin.colorNode = vec4(tint, 1); skin.emissiveNode = tint.mul(0.1); s.cover(ground); const n = (v: number) => Math.round(v * (high ? 1 : 0.6));
    const put = (g: THREE.BufferGeometry, count: number, m: THREE.Material = skin) => { const mesh = new THREE.InstancedMesh(g, m, count); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };
    const bed = (g: THREE.BufferGeometry, count: number, size: [number, number], near: number, gone: [number, number], up = false, first: [number, number, number][] = []): void => { const list = s.spots(count, size, near, gone, first), mesh = put(g, list.length); s.beds.push({ mesh, list, up }); s.quilts.push(mesh); };
    bed(shaped(costata(K())), n(44), [1.4, 3.8], 7, [0, 0.72], false, [[-4.6, 11, 3.6], [3.6, 13, 2.6], [0.4, 7, 4.4]]); await pause(); bed(shaped(yorgia(K())), n(16), [2, 4], 10, [0.15, 0.7], false, [[6.6, 7.5, 3.8]]); await pause();
    bed(shaped(tribrachidium(K())), n(40), [0.7, 1.3], 6, [0.1, 0.9], false, [[-1.2, 14, 1.2]]); await pause();
    for (let i = 0; i < 2; i++) { bed(shaped(arborea(K(), 3 + i)), n(13), [7, 13], 20, [0.3, 1], true, i ? [[11, 1, 11]] : [[-11.5, 2, 12]]); await pause(); } bed(shaped(funisia(K(), 5)), n(60), [3, 5.5], 17, [0.45, 1], true); await pause();
    // Cloudina: cups of limestone stuck one in the other.
    const cups = (k: Kit) => k.surface(high ? 54 : 30, high ? 12 : 8, (u, v) => { const a = -v * TAU, t = u * 9, j = t - Math.floor(t), w = 0.028 + 0.017 * j + 0.012 * u, b = 0.1 * Math.sin(u * 3.1); return [b + Math.cos(a) * w, u, 0.05 * Math.sin(u * 5) + Math.sin(a) * w]; }, { color: (u) => [0.8 + 0.15 * (u * 9 % 1), 0.64 + 0.2 * (u * 9 % 1), 0.42 + 0.2 * (u * 9 % 1)] });
    const list = s.spots(n(40), [1, 1], 15, [0, 0.4], [[-7.5, 8, 1], [8.4, 6, 1], [2.4, 2, 1]]).flatMap((c) => Array.from({ length: 7 }, () => ({ x: c.x + (s.r() - 0.5) * 1.5, z: c.z + (s.r() - 0.5) * 1.5, size: 1.6 + 1.9 * s.r(), turn: s.r() * TAU, at: c.at, lean: (s.r() - 0.5) * 0.9 }))); s.tubes = { mesh: put(shaped(cups(K())), list.length), list, up: true }; s.worms.push(s.tubes.mesh); await pause();
    // Loose sand thrown up where a worm went down.
    const grain = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), q = positionWorld as any, lump = mx_noise_float(q.mul(3.1)) as any; grain.colorNode = vec4(mix(vec3(0.3, 0.235, 0.15), vec3(0.47, 0.385, 0.26), lump.mul(0.5).add(0.5)), 1);
    const heap = shaped(K().surface(12, 20, (u, v) => { const a = -v * TAU, r = u * (1 + 0.1 * Math.sin(a * 3)); return [Math.cos(a) * r, 0.34 * Math.exp(-(((r - 0.42) / 0.26) ** 2)) - 0.05, Math.sin(a) * r]; }, { color: [1, 1, 1] }));
    for (let i = 0; i < n(90); i++) { const near = i < 14, x = near ? (s.r() - 0.5) * 20 : (s.r() - 0.5) * 90, z = near ? 3 + s.r() * 13 : 14 - s.r() * 60; s.dug.push({ x, z, size: 0.5 + 0.9 * s.r(), at: s.r() }); }
    const flesh = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }); flesh.colorNode = vec4(0.62, 0.27, 0.19, 1); flesh.emissiveNode = vec3(0.05, 0.018, 0.012);
    for (let i = 0; i < 9; i++) s.crew.push({ x: [-5, 3.5, 7, -9, 0, 12, -15, 5, -3][i], z: [10, 12.5, 4, 2, 6, -4, -7, -12, -3][i], way: [1.2, -1.9, -1.2, 1.6, 2.6, -1.7, 1.1, 0.4, -0.6][i], pace: 0.9 + 0.5 * s.r(), seed: s.r() * 9, from: i * 0.5, long: 4.6 + 2 * s.r() });
    // Reuse the sand rings and the same draw call. Keep the foreground readable between tracks.
    s.dug = s.dug.filter(({ x, z }) => Math.abs(x) > 10 || z < 0);
    for (const w of s.crew) for (const d of crossings(w.seed, w.pace, 21)) {
      const side = 0.55 * Math.sin(d * 0.9 + w.seed);
      s.dug.push({ x: w.x + Math.sin(w.way) * d + Math.cos(w.way) * side,
        z: w.z + Math.cos(w.way) * d - Math.sin(w.way) * side,
        size: 0.68, at: 0, crossed: d / w.pace });
    }
    s.heaps = put(heap, s.dug.length, grain); s.worms.push(s.heaps);
    s.body = put(new THREE.SphereGeometry(1, high ? 14 : 9, high ? 10 : 7), s.crew.length * BEADS, flesh); s.worms.push(s.body); await pause(); return s;
  }
  /** Lays the mat over the sand of the other films. Where it breaks up, bare sand shows. */
  private cover(ground: THREE.Mesh): void {
    const m = ground.material as THREE.MeshStandardNodeMaterial, p = (positionWorld as any).xz, was = m.colorNode as any, big = mx_noise_float(p.mul(0.11)) as any, mid = mx_noise_float(p.mul(0.47).add(7)) as any, fine = mx_noise_float(p.mul(3.3)) as any, thread = smoothstep(0.1, 0.01, (mx_noise_float(p.mul(1.25).add(fine.mul(0.16))) as any).abs());
    const left = smoothstep(-0.1, 0.1, (this.mat as any).mul(2.3).sub(1.15).add(big.mul(0.55)).add(mid.mul(0.45)).add(fine.mul(0.14))), green = mix(vec3(0.085, 0.095, 0.03), vec3(0.2, 0.18, 0.06), big.mul(0.6).add(mid.mul(0.5)).add(0.5).clamp(0, 1)).mul(fine.mul(0.34).add(1)).add(vec3(0.1, 0.105, 0.03).mul(thread)); m.colorNode = vec4(mix(was.rgb, green, left.mul(smoothstep(0, 0.03, this.mat))), 1);
  }
  private spots(count: number, size: [number, number], near: number, gone: [number, number], first: [number, number, number][]): Bed['list'] {
    const { r } = this, out = first.map(([x, z, s]) => ({ x, z, size: s, turn: r() * TAU, at: lerp(...gone, 0.6 + 0.3 * r()), lean: (r() - 0.5) * 0.12 }));
    while (out.length < count) { const x = (r() - 0.5) * 120, z = 18 - r() * 84, s = lerp(size[0], size[1], r()); if (Math.hypot(x, z - 24) < near || (Math.abs(x) < near * 0.4 && z > 4 && near > 12) || out.some((o) => Math.hypot(o.x - x, o.z - z) < (o.size + s) * (near > 12 ? 0.16 : 0.5))) continue; out.push({ x, z, size: s, turn: r() * TAU, at: lerp(...gone, r()), lean: (r() - 0.5) * 0.12 }); } return out;
  }
  private slope(x: number, z: number): [number, number] { const e = 0.8; return [Math.atan2(floorAt(x, z + e) - floorAt(x, z - e), 2 * e), Math.atan2(floorAt(x + e, z) - floorAt(x - e, z), 2 * e)]; }
  /** One after another they slacken, sink and are gone. */
  fade(t: number, clock: number): void {
    this.mat.value = 1; const { o } = this;
    for (const { mesh, list, up } of this.beds) { list.forEach((s, i) => { const at = 4.6 + s.at * 11.4, limp = smooth(at, at + 1.8, t), gone = smooth(at + 1, at + 3.4, t), sway = up ? 0.05 * Math.sin(clock * 0.9 + s.x * 0.1 + s.turn) * (1 - limp) : 0, [a, b] = up ? [0, 0] : this.slope(s.x, s.z); o.position.set(s.x, floorAt(s.x, s.z) + (up ? -0.03 * s.size : 0.03) - gone * (up ? 0.5 : 0.34), s.z); o.rotation.set(-a + sway + (up ? limp * (1.35 + s.lean) : 0), 0, b); if (up) o.rotation.y = s.turn; else o.rotateY(s.turn); const k = Math.max(1e-4, 1 - gone); o.scale.set(s.size * (up ? k : lerp(0.94, 1, k)), s.size * (up ? k : Math.max(0.02, k * lerp(1, 0.5, limp))), s.size * (up ? k : lerp(0.94, 1, k))); if (gone > 0.995) o.scale.setScalar(1e-4); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }
  }
  /** Worms loop in and out of the floor, and the mat breaks up around them. */
  dig(t: number, clock: number): void {
    this.mat.value = lerp(0.86, 0.14, smooth(5, 18.5, t)); const { o } = this;
    this.tubes.list.forEach((s, i) => { o.position.set(s.x, floorAt(s.x, s.z) - 0.1, s.z); o.rotation.set(s.lean + 0.015 * Math.sin(clock + i), s.turn, s.lean * 0.6, 'YXZ'); o.scale.setScalar(s.size); o.updateMatrix(); this.tubes.mesh.setMatrixAt(i, o.matrix); }); this.tubes.mesh.instanceMatrix.needsUpdate = true;
    this.dug.forEach((s, i) => { const k = Math.max(1e-4, s.crossed === undefined ? smooth(3 + s.at * 13, 5 + s.at * 13, t) : smooth(s.crossed, s.crossed + 0.65, t)); o.position.set(s.x, floorAt(s.x, s.z), s.z); o.rotation.set(0, s.at * 40, 0); o.scale.set(s.size * k ** 0.5, s.size * k, s.size * k ** 0.5); o.updateMatrix(); this.heaps.setMatrixAt(i, o.matrix); }); this.heaps.instanceMatrix.needsUpdate = true;
    this.crew.forEach((w, n) => { for (let j = 0; j < BEADS; j++) {
      const e = j / (BEADS - 1), d = (t + w.seed) * w.pace - e * w.long - w.seed * w.pace, side = 0.55 * Math.sin(d * 0.9 + w.seed), x = w.x + Math.sin(w.way) * d + Math.cos(w.way) * side, z = w.z + Math.cos(w.way) * d - Math.sin(w.way) * side, deep = wormDepth(d, w.seed), thick = 0.19 * Math.sqrt(clamp(1 - Math.abs(2 * e - 1) ** 5)) * (1 - 0.25 * e) * (1 + 0.07 * Math.sin(e * 90) + 0.13 * Math.sin(e * 17 - t * 4.2));
      o.position.set(x, floorAt(x, z) + Math.min(0.15, deep) - (deep < 0 ? 0.25 : 0) * smooth(0, -0.2, deep), z); o.rotation.set(0, w.way, 0); o.scale.set(thick, thick, Math.max(thick, w.long / BEADS * 0.9)); o.updateMatrix(); this.body.setMatrixAt(n * BEADS + j, o.matrix);
    } }); this.body.instanceMatrix.needsUpdate = true;
  }
}
