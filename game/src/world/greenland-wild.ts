import * as THREE from 'three/webgpu';
import { attribute, positionWorld, texture, vec4 } from 'three/tsl';
import { clamp, lerp, rng } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import { armAt, brink, plain } from '../game/river-plain.ts';
import { Shoals, type Neighbour } from '../game/shallows.ts';
import { mudTexture } from './textures.ts';
import type { Spot } from './orsten.ts';

/** What fills the distance of East Greenland's plain and its open river: young trees and thickets behind the flat, and what the water carries past. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * A young Pseudobornia: a jointed stem with side branches at the joints, and on them whorls of leaves that are split into narrow strips like a torn fan.
 * It is known from rocks of about this age on Bear Island and in Alaska (en.wikipedia.org/wiki/Pseudobornia). That it grew here, beside the water, is our guess.
 */
export function pseudobornia(k: Kit, seed: number): Kit {
  const r = rng(seed * 37 + 11), low = k.detail < 0.5, joints = low ? 7 : 11, bark: P3 = [0.17, 0.13, 0.06], green: P3 = [0.13, 0.17, 0.045], dark: P3 = [0.07, 0.115, 0.03], lit: P3 = [0.27, 0.33, 0.09], bend = (r() - 0.5) * 0.12, at = (t: number): P3 => [bend * t * t, t * 1.02 - 0.03, bend * 0.6 * Math.sin(t * 2)];
  k.tube([0, 0.33, 0.66, 1].map(at), (t) => 0.014 * (1 - 0.78 * t) * (1 + 0.22 * Math.max(0, Math.cos(t * joints * TAU)) ** 6), { color: (t) => mix3(bark, green, clamp(t * 1.5 + 0.3 * Math.max(0, Math.cos(t * joints * TAU)) ** 6)) }, low ? 8 : 34, low ? 4 : 7);
  const fan = (c: P3, a: number, l: number, up: number, wide: number): void => { const n = low ? 2 : 4, tint = mix3(dark, lit, 0.25 + 0.75 * r()); for (let i = 0; i < n; i++) { const b = a + ((i + 0.5) / n - 0.5) * wide, s = Math.sin(b), q = Math.cos(b), e = l * (low ? 0.085 : 0.042), d = l * (0.85 + 0.25 * r()), y = c[1] + up * d; k.blade([[c[0] + q * e * 0.3, c[1], c[2] - s * e * 0.3], [c[0] - q * e * 0.3, c[1], c[2] + s * e * 0.3]], [[c[0] + s * d + q * e, y - 0.12 * l, c[2] + q * d - s * e], [c[0] + s * d - q * e, y, c[2] + q * d + s * e]], { color: (u) => mix3(dark, tint, 0.3 + 0.7 * u), thin: 0.6 }, 0.008, 2, 2, 0); } };
  for (let j = 2; j <= joints; j++) {
    const t = j / joints, c = at(t * 0.99), turn = r() * TAU; if (j === joints) { for (let w = 0; w < 5; w++) fan(c, turn + (w / 5) * TAU, 0.085, 0.8, 0.9); continue; }
    for (let b = 0; b < 2; b++) { const a = turn + b * (2.5 + r()), l = 0.3 * Math.sin(Math.PI * clamp(0.16 + 0.82 * (1 - t) + 0.1)) * (0.75 + 0.5 * r()) + 0.05, s = Math.sin(a), q = Math.cos(a), way = (u: number): P3 => [c[0] + s * l * u, c[1] + l * (0.75 * u - 0.28 * u * u), c[2] + q * l * u]; k.tube([way(0), way(0.5), way(1)], (u) => 0.0048 * (1 - 0.65 * u), { color: (u) => mix3(bark, green, 0.3 + 0.7 * u) }, low ? 3 : 8, low ? 3 : 4); const whorls = low ? 2 : 4; for (let i = 1; i <= whorls; i++) { const p = way(i / whorls), n = low ? 3 : 4, o = r() * TAU; for (let w = 0; w < n; w++) fan(p, o + (w / n) * TAU, 0.07 * (1.15 - 0.35 * (i / whorls)), 0.45, 0.95); } }
  } return k;
}
/** One half of the shell of a big river mussel, lying on the bed. Archanodon, from rivers of this time in North America, grew past 20 cm (doi.org/10.3390/geosciences7040102); that such shells lay here too is our guess. */
export function mussel(k: Kit): Kit {
  const dark: P3 = [0.1, 0.085, 0.045], pale: P3 = [0.36, 0.31, 0.21]; return k.surface(11, 20, (u, v) => { const a = v * TAU, out = u * (1 + 0.16 * Math.cos(a) - 0.1 * Math.cos(2 * a)); return [Math.sin(a) * out * 0.27, 0.17 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + 0.25 * Math.cos(a) * u), Math.cos(a) * out * 0.5]; }, { color: (u) => mix3(pale, dark, clamp(0.35 + 0.4 * Math.sin(u * 46) * u + 0.55 * u - 0.25)) });
}

/** Cuts a wood into pieces that stand close together, so that what lies behind the lens costs nothing. */
export function pieces(o: THREE.InstancedMesh, wide = 1700): THREE.Group {
  const all = new THREE.Group(), M = new THREE.Matrix4(), C = new THREE.Color(), parts = new Map<string, number[]>(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const k = `${Math.round(M.elements[12] / wide)} ${Math.round(M.elements[14] / wide)}`; parts.set(k, [...(parts.get(k) ?? []), i]); }
  for (const own of parts.values()) { const m = new THREE.InstancedMesh(o.geometry, o.material, own.length); own.forEach((n, i) => { o.getMatrixAt(n, M); m.setMatrixAt(i, M); if (o.instanceColor) { o.getColorAt(n, C); m.setColorAt(i, C); } }); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.computeBoundingSphere(); all.add(m); } return all;
}
/** Places for clumps in the distance: back from the flat, and over on the other bank. `least` is how far back they start. */
function stands(seed: number, n: number, each: number, size: [number, number], where: (r: () => number) => [number, number], apart: number): Spot[] {
  const r = rng(seed), list: Spot[] = []; while (list.length < n) { const [x, z] = where(r), m = Math.ceil(each * (0.4 + r())); for (let i = 0; i < m && list.length < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * apart; list.push({ x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, size: lerp(...size, r() ** 1.6), yaw: r() * TAU, tilt: (r() - 0.5) * 0.14, sink: 3 }); } } return list;
}
/** Everything here stands beyond where the play goes on, so it is set up once, and nothing of it has to be sorted or faded. */
export function backdrop(low: boolean, bush: THREE.BufferGeometry, sapling: THREE.BufferGeometry, reed: THREE.BufferGeometry[]): THREE.Group {
  const all = new THREE.Group(), leaf = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }), p = positionWorld as any, grain = (texture(mudTexture(256), p.xz.add(p.y).div(70)) as any).a; const tint = (attribute('tint', 'vec4') as any).xyz; leaf.colorNode = vec4(tint.mul(grain.mul(1.05).add(0.55)), 1); leaf.emissiveNode = tint.mul(0.07);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), C = new THREE.Color(), r = rng(905), set = (g: THREE.BufferGeometry, spots: Spot[], wide = 1): void => { const o = new THREE.InstancedMesh(g, leaf, spots.length); spots.forEach((s, i) => { o.setMatrixAt(i, M.compose(new THREE.Vector3(s.x, plain(s.x, s.z) - s.sink, s.z), q.setFromEuler(e.set(s.tilt, s.yaw, s.tilt * 0.5)), new THREE.Vector3(s.size * wide, s.size, s.size * wide))); const t = 0.72 + r() * 0.55; o.setColorAt(i, C.setRGB(t * (0.95 + r() * 0.3), t, t * 0.9)); }); all.add(pieces(o)); };
  const clear = (x: number, z: number) => armAt(x, z) > 1.15, inland = (r: () => number): [number, number] => { for (;;) { const x = -850 - r() * 680, z = (r() - 0.5) * 3600; if (clear(x, z)) return [x, z]; } }, over = (r: () => number): [number, number] => { const z = (r() - 0.5) * 6200; return [brink(z) + 1300 + r() * 320, z]; };
  set(bush, stands(901, low ? 64 : 520, 9, [45, 125], inland, 120), 1.35); set(sapling, stands(902, low ? 20 : 90, 3, [170, 430], (r) => (r() < 0.7 ? [inland(r)[0] - 120, (r() - 0.5) * 3800] : over(r)), 130));
  set(bush, stands(907, low ? 24 : 260, 8, [70, 190], over, 120), 1.5);
  reed.forEach((g, i) => set(g, stands(903 + i, low ? 20 : 105, 8, [110, 300], (r) => (r() < 0.62 ? inland(r) : over(r)), 75), 1.15)); return all;
}

/** What the river carries past: bits of leaf and twig in the water and on it. They go with the current, and come round again upstream of the eye. */
export class Flotsam {
  readonly mesh: THREE.InstancedMesh; private bits: { x: number; z: number; high: number; size: number; spin: number; long: boolean }[]; private clock = 0;
  constructor(low: boolean) {
    const r = rng(611), n = low ? 46 : 130, g = new THREE.PlaneGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const t = a.getZ(i) + 0.5; a.setXYZ(i, a.getX(i) * (0.25 + 0.75 * Math.sin(Math.PI * clamp(t * 0.86 + 0.07))), 0.16 * Math.sin(t * 3), a.getZ(i)); } g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }); this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; const C = new THREE.Color();
    this.bits = Array.from({ length: n }, (_, i) => { const t = 0.7 + r() * 0.8, old = r() < 0.55; this.mesh.setColorAt(i, old ? C.setRGB(0.24 * t, 0.15 * t, 0.06 * t) : C.setRGB(0.15 * t, 0.19 * t, 0.055 * t)); return { x: r() * 900, z: r() * 900, high: i % 5 < 2 ? 1 : 0.1 + 0.8 * r(), size: 1.6 + 3.4 * r() ** 2, spin: (r() - 0.5) * 1.6, long: r() < 0.3 }; });
  }
  private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private one = new THREE.Vector3();
  update(dt: number, me: { x: number; z: number }, level: number, ground: (x: number, z: number) => number): void {
    this.clock += dt; const T = this.clock, wrap = (v: number, mid: number) => mid + ((((v - mid + 450) % 900) + 900) % 900) - 450; let any = false; this.bits.forEach((b, i) => {
      const flow = b.high === 1 ? 24 : 17, x = wrap(b.x + 14 * Math.sin(T * 0.13 + b.z), me.x), z = wrap(b.z + T * flow, me.z), out = x - brink(z), floor = out < 40 || out > 1180 ? 1e6 : ground(x, z), deep = level - floor; if (deep < 7) return void this.mesh.setMatrixAt(i, this.M.makeScale(0, 0, 0)); any = true;
      // Each one shrinks away at the edge of the square, so that none is seen to jump across.
      const edge = clamp((450 - Math.max(Math.abs(x - me.x), Math.abs(z - me.z))) / 70), up = b.high === 1; this.at.set(x, up ? level - 0.25 : floor + 3 + (deep - 7) * clamp(b.high + 0.06 * Math.sin(T * 0.4 + b.x)), z); this.q.setFromEuler(this.e.set(up ? 0 : T * b.spin, b.x + T * b.spin * 0.4, up ? 0 : T * b.spin * 0.7)); const s = b.size * edge; this.mesh.setMatrixAt(i, this.M.compose(this.at, this.q, this.one.set(s * (b.long ? 0.12 : 0.5), s * 0.6, s * (b.long ? 2.6 : 1))));
    }); this.mesh.visible = any; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Shoals of young fish in the open river. They stay around the player, wherever that is, so that the water is never empty, and nobody can catch them: they are too small for a big hunter and too quick for a small one. */
export class RiverShoals {
  readonly rules: Shoals; private me = { x: 800, z: 0 };
  constructor(ground: (x: number, z: number) => number, low: boolean) { this.rules = new Shoals(ground, low ? 4 : 9, low ? 7 : 13, [9, 17], { high: 0.3, spot: (r) => { const z = this.me ? this.me.z + (r() - 0.5) * 1000 : (r() - 0.5) * 1000; return { x: brink(z) + 200 + r() * 640, z }; } }, 31); this.rules.wary = [1.5, 0.35]; }
  update(dt: number, me: { x: number; z: number }, level: number, them: Neighbour[]): void {
    this.me = me; const S = this.rules; S.shoals.forEach((s, i) => { if (Math.hypot(s.x - me.x, s.z - me.z) < 1000) return; const side = i % 2 ? 1 : -1, z = me.z + side * (620 + i * 30), x = brink(z) + 220 + ((i * 167) % 700); if (Math.hypot(x - me.x, z - me.z) > 980) return; s.x = x; s.z = z; s.goal = { x: brink(me.z) + 250 + ((i * 211) % 600), z: me.z }; s.wait = 0; for (const f of S.fish) if (f.shoal === i) { f.x = x + 20 * Math.sin(f.seed); f.z = z + 20 * Math.cos(f.seed); } });
    S.update(dt, level, them);
  }
}
