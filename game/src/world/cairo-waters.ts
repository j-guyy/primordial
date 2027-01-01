import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, normalWorldGeometry, positionGeometry, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, rng } from '../core/noise.ts';
import { parts } from '../core/veil.ts';
import { cairoFlock } from '../creature/cairo-fish.ts';
import { Herd } from '../creature/flesh.ts';
import { Fish, FishHide } from '../creature/greenland-fish.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import { BRANCHES, flow, JAM, POND, pondMid, pondShape, RIVER, riverMid, roofHalf, SUNKEN } from '../game/cairo-map.ts';
import type { Groenlandaspis } from '../game/groenlandaspis.ts';
import type { Lurker } from '../game/shallows.ts';
import { FISH } from '../periods/greenland-models.ts';
import { aneurophyte, sprays } from './cairo-flora.ts';
import type { Local } from './community.ts';
import { beds, rooted, shaped, type Garden } from './garden.ts';
import { mussel } from './greenland-wild.ts';
import { fell } from './joggins.ts';
import { mudTexture } from './textures.ts';
import { softNoise } from '../ui/globe.ts';

/** What one sees in the pool and the river, and the leaves that show the way out of the wood. Where everything is and moves comes from the rules. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const BARK: P3 = [0.1, 0.066, 0.04], DEAD: P3 = [0.3, 0.18, 0.08], GREEN: P3 = [0.16, 0.2, 0.055];
/** A fallen branch of Eospermatopteris, from its butt at 0 to its tufts at 1. It lies on its tips, arched like a low roof, `long` cm in the game. */
function branch(k: Kit, seed: number, long: number): Kit {
  const r = rng(seed * 53 + 9), low = k.detail < 0.5, arch = (t: number) => (0.5 + 8.6 * Math.sin(Math.PI * clamp(t * 0.86 + 0.02)) ** 0.8) / long, stem = (t: number): P3 => [0.012 * Math.sin(t * 5 + seed), arch(t), t * 0.94]; k.tube([stem(0), stem(0.25), stem(0.5), stem(0.75), stem(1)], (t) => (1.5 * (1 - 0.72 * t)) / long, { color: (t) => mix3(BARK, DEAD, t * 0.5) }, low ? 9 : 18, low ? 7 : 11); k.ball([0.012 * Math.sin(seed), arch(0), 0], [1.45 / long, 1.45 / long, 0.5 / long], { color: [0.24, 0.17, 0.09] }, 8, 5);
  const rows = low ? 7 : 11; for (let i = 0; i < rows; i++) for (const e of [-1, 1]) {
    const t = 0.14 + 0.8 * ((i + (e > 0 ? 0.4 : 0)) / rows), p = stem(t), wide = (roofHalf(t + 0.12) / long) * (0.95 + 0.25 * r()), ahead = 0.11 + 0.1 * r(), tone = mix3(mix3(BARK, DEAD, 0.5 + 0.5 * r()), GREEN, r() < 0.45 ? 0.75 : 0.15), drop = p[1], f = (u: number): P3 => [p[0] + e * wide * u, p[1] + (0.9 / long) * Math.sin(u * 3) - drop * 0.96 * u ** 2.2, p[2] + ahead * u]; k.tube([f(0), f(0.4), f(0.75), f(1)], (u) => (0.42 * (1 - 0.6 * u)) / long, { color: tone }, low ? 4 : 8, low ? 3 : 5);
    // Each ends in forked twigs, the finest parts of this tree without leaves.
    const m = low ? 6 : 12, thin = (low ? 0.2 : 0.17) / long; for (let j = 0; j < m; j++) {
      const u = 0.16 + 0.84 * (j / (m - 1)), q = f(u), a = (e > 0 ? 1.1 : -1.1) + (j % 2 ? 0.75 : -0.75) + (r() - 0.5) * 0.6, l = (0.085 + 0.055 * r()) * (1 - 0.3 * u), fall = Math.min(q[1] - 0.2 / long, l * 0.35), at = (v: number, side: number): P3 => { const w = a + side * 0.55 * Math.max(0, v - 0.35), o = l * v; return [q[0] + Math.sin(w) * o, q[1] + 0.008 * Math.sin(v * 3) - fall * v * v, q[2] + Math.cos(w) * o]; };
      k.tube([at(0, 0), at(0.55, 0.4), at(1, 1)], (v) => thin * (1.15 - 0.85 * v), { color: tone }, low ? 2 : 4, 3); k.tube([at(0.35, 0), at(0.7, -0.9), at(0.95, -1.5)], (v) => thin * (0.95 - 0.7 * v), { color: mix3(tone, DEAD, 0.3) }, low ? 2 : 4, 3);
      if (!low) for (const [v0, side] of [[0.6, 1.9], [0.72, -2.4]] as const) { const b = at(v0, side * 0.3); k.tube([b, [b[0] + Math.sin(a + side * 0.5) * l * 0.34, Math.max(0.12 / long, b[1] - l * 0.1), b[2] + Math.cos(a + side * 0.5) * l * 0.34]], (v) => thin * (0.7 - 0.5 * v), { color: mix3(tone, GREEN, 0.3) }, 2, 3); }
    }
  } return k;
}
/** Old stem without its skin: strands that run along the branch, dark furrows between them, and pale patches where the outside has come off. */
function ridged(m: THREE.MeshStandardNodeMaterial): void {
  const p = positionGeometry as any, side = p.x.mul(1.2).add(p.y.mul(2.1)), a = texture(softNoise(), vec2(side.mul(11), p.z.mul(0.5))) as any, b = texture(softNoise(), vec2(side.mul(26).add(0.4), p.z.mul(1.6))) as any, c = texture(softNoise(), vec2(p.x.add(p.y), p.z).mul(1.3)) as any;
  const strand = a.r.mul(0.6).add(b.r.mul(0.4)), dark = smoothstep(0.38, 0.58, strand), bare = smoothstep(0.52, 0.66, c.g.mul(0.7).add(b.g.mul(0.3))), was = (m.colorNode as any).xyz; m.colorNode = vec4(was.mul(dark.mul(0.5).add(0.95)).mul(bare.mul(vec3(0.75, 0.62, 0.42)).add(0.8)), 1); m.emissiveNode = (m.emissiveNode as any).add(was.mul(0.14)).mul(dark.mul(0.5).add(0.5)); m.roughness = 0.62;
  m.normalNode = cameraViewMatrix.mul(vec4((normalWorldGeometry as any).add((vec3 as any)(a.b.sub(0.5).mul(0.45).add(b.b.sub(0.5).mul(0.6)), b.a.sub(0.5).mul(0.3), a.a.sub(0.5).mul(0.3))).normalize(), 0)).xyz.normalize();
}
const grow = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.setAttribute('grow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1.0006), 1)); return g; };

/** A lobe-finned fish on the hunt. */
class LobeFin {
  readonly herd: Herd; private art: Fish; private was = { x: 0, z: 0, yaw: 0 };
  constructor(hide: FishHide) { this.herd = new Herd(hide, 1, FISH.eusthenodon); this.herd.room = 0.05; this.art = new Fish(hide, 'eusthenodon'); }
  show(h: Lurker, dt: number): void { const a = this.art, d = dt || 1e-3, gone = Math.hypot(h.x - this.was.x, h.z - this.was.z) > h.length; a.stance.length = h.length; a.update(dt, { speed: clamp(h.speed / h.length, 0, 3), turn: gone ? 0 : clamp(Math.atan2(Math.sin(h.yaw - this.was.yaw), Math.cos(h.yaw - this.was.yaw)) / d, -2.4, 2.4), jaw: h.jaw }); a.x = h.x; a.y = h.y; a.z = h.z; a.yaw = h.yaw; a.stance.place.set(h.x, h.y, h.z); this.was = { x: h.x, z: h.z, yaw: h.yaw }; this.herd.show(0, a.stance, 1); }
}

export class CairoWaters {
  readonly root = new THREE.Group(); private roofs: THREE.InstancedMesh[] = []; private lobes: LobeFin[]; private kin: Flock; private flecks: THREE.InstancedMesh; private bits: { x: number; z: number; high: number; size: number; spin: number; at: number }[]; private leaves: THREE.InstancedMesh; private beat = 0; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private at = new THREE.Vector3(); private s = new THREE.Vector3(); private still: THREE.Group; private up = BRANCHES.map(() => 0);
  constructor(private ground: (x: number, z: number) => number, litter: THREE.BufferGeometry, low: boolean, lying: THREE.Material, timber: THREE.Material) {
    const hide = new FishHide('eusthenodon', low ? 0.4 : 0.9); this.lobes = [0, 1].map(() => new LobeFin(hide)); for (const l of this.lobes) this.root.add(l.herd.mesh); this.kin = cairoFlock('groenlandaspis', 18, low ? 0.5 : 1.1); this.root.add(this.kin.mesh);
    const skin = rooted([0.13, 0.085, 0.05], 0, 24); ridged(skin); parts(skin); const kinds = low ? 2 : 4; for (let n = 0; n < kinds; n++) { const own = BRANCHES.filter((_, i) => i % kinds === n), o = new THREE.InstancedMesh(grow(shaped(branch(new Kit(low ? 0.4 : 1), n + 1, 58))), skin, own.length); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.roofs.push(o); this.root.add(o); }
    // Leaves and crumbs that the current carries, all through the water, so that one sees how fast it runs.
    const r = rng(6110), n = low ? 50 : 130, loose = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }); loose.colorNode = vec4((attribute('tint', 'vec4') as any).xyz.mul(1.5).add(vec3(0.02, 0.022, 0.004)), 1); loose.emissiveNode = (attribute('tint', 'vec4') as any).xyz.mul(0.12); this.flecks = new THREE.InstancedMesh(litter, loose, n); this.flecks.frustumCulled = false; this.bits = Array.from({ length: n }, () => ({ x: (r() - 0.5) * 500, z: (r() - 0.5) * 760, high: r() < 0.25 ? 1 : r() ** 1.3, size: 1.6 + 4.2 * r() ** 2, spin: (r() - 0.5) * 2.4, at: 0 })); const sunlit = loose.clone(); sunlit.colorNode = vec4((attribute('tint', 'vec4') as any).xyz.mul(1.25).add(vec3(0.07, 0.065, 0.01)), 1); sunlit.emissiveNode = (attribute('tint', 'vec4') as any).xyz.mul(0.5).add(vec3(0.03, 0.026, 0.004)); this.leaves = new THREE.InstancedMesh(litter, sunlit, 84); this.leaves.frustumCulled = false; this.root.add(this.flecks, this.leaves);
    // Sunken logs in the river, and the jam that closes it.
    this.still = new THREE.Group(); for (const o of [...SUNKEN.map((l) => ({ ...l, y: ground(l.x, l.z) + l.r * 0.35, tip: 0 })), ...JAM.map((l) => ({ ...l, tip: 0.25 * Math.sin(l.seed * 2.3) }))]) { const g = new THREE.Group(), m = new THREE.Mesh(fell(o.long, o.r, low), lying); m.castShadow = m.receiveShadow = true; g.add(m); for (const s of [-1, 1]) { const d = new THREE.Mesh(shaped(new Kit(1).surface(5, 20, (u, v) => { const a = v * TAU * s, R = o.r * (s < 0 ? 0.97 : 0.86) * u; return [Math.cos(a) * R, Math.sin(a) * R, 1.2 * Math.sin(u * 9 + a * 3) * (1 - u)]; }, { color: (u) => { const c = 0.75 + 0.4 * Math.sin(u * 34); return [c, c, c]; } })), timber); d.position.z = s * (o.long / 2 - 6); g.add(d); } g.position.set(o.x, o.y, o.z); g.rotation.set(o.tip, o.yaw, 0, 'YXZ'); this.still.add(g); } this.root.add(this.still);
  }
  *all(R: Groenlandaspis): Generator<Local> { if (R.place === 'pool') { const h = R.pool.hunter; yield { id: 'cairo-lobefin', x: h.x, y: h.y, z: h.z, length: h.length }; for (const q of R.pool.shrimps) yield { id: 'clam-shrimp', x: q.x, y: q.y, z: q.z, length: q.length }; } if (R.place === 'river') { for (const h of R.river.hunters) yield { id: 'cairo-lobefin', x: h.x, y: h.y, z: h.z, length: h.length }; for (const q of R.river.bits) yield { id: 'clam-shrimp', x: q.x, y: q.y, z: q.z, length: q.length }; } }
  private pose(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, pitch: number, yaw: number, roll: number, w: number, h = w, d = w): void { m.setMatrixAt(i, this.M.compose(this.at.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, yaw, roll)), this.s.set(w, h, d))); }
  /** The first time, or after a jump, everything is where it belongs at once. */
  update(dt: number, R: Groenlandaspis): void {
    const me = R.me, place = R.place, pool = place === 'pool', river = place === 'river'; this.beat += dt; this.still.visible = river; for (const o of this.roofs) o.visible = pool; this.flecks.visible = river; this.leaves.visible = !!R.way; this.kin.mesh.visible = river; this.lobes.forEach((l, i) => (l.herd.mesh.visible = (pool && !i) || river));
    if (pool) { const P = R.pool; this.lobes[0].show(P.hunter, dt); const K = this.roofs.length, seen = this.roofs.map(() => 0); BRANCHES.forEach((b, i) => { const u = (this.up[i] = damp(this.up[i], P.roofs[i].up, 16, dt)), j = i % K, shake = u > 0.05 && u < 0.95 ? 0.02 * Math.sin(this.beat * 31) : 0; this.pose(this.roofs[j], seen[j]++, b.x, this.ground(b.x, b.z) + 0.2, b.z, -0.02 - 0.34 * u + shake, b.yaw, shake * 2, b.long); }); for (const o of this.roofs) o.instanceMatrix.needsUpdate = true; }
    if (river) {
      const near = [...R.river.hunters].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); this.lobes.forEach((l, i) => l.show(near[i], dt)); R.river.kin.forEach((k, i) => { const on = Math.abs(k.z - me.z) < 700; this.kin.set(i, { x: k.x + 0.5 * Math.sin(this.beat * 0.9 + k.seed), y: k.y, z: k.z }, on ? k.length : 0, k.yaw + 0.06 * Math.sin(this.beat * 1.1 + k.seed * 2), 0.03, this.beat * 3.4 + k.seed, 0.4, 0, 0.1 * Math.sin(this.beat + k.seed), 0); });
      this.bits.forEach((b, i) => { const wrap = (v: number, w: number) => ((((v + w) % (2 * w)) + 2 * w) % (2 * w)) - w, z0 = me.z + wrap(b.z - me.z, 380), mid = riverMid(z0), floor = this.ground(mid + b.x, z0), deep = -floor, v = flow(z0, b.high * deep); b.z = z0 + v * dt; b.at = this.beat * b.spin + i; const out = Math.abs(b.x) > RIVER.half - 30 || deep < 20 ? 0 : 1, rim = clamp((380 - Math.abs(z0 - me.z)) / 60) * out, top = b.high === 1; this.pose(this.flecks, i, mid + b.x + 5 * Math.sin(this.beat * 0.5 + i), top ? 0.1 : floor + 2 + (deep - 4) * b.high * 0.95, z0, top ? 0 : b.at, i + b.at * 0.4, top ? 0 : b.at * 0.7, b.size * rim); }); this.flecks.instanceMatrix.needsUpdate = true;
    }
    if (R.way) { const W = R.way; W.leaves.forEach((l, i) => { const g = this.ground(l.x, l.z); this.pose(this.leaves, i, l.x, Math.max(lerp(W.level + 0.1, g, l.still ? 0 : (i % 5) * 0.13), g + 0.6), l.z, l.still || i % 5 === 0 ? 0 : this.beat * 0.7 + i, l.yaw, 0, l.size * 1.3); }); this.leaves.instanceMatrix.needsUpdate = true; }
  }
}
/** What lies and grows in the pool and the river and never moves. */
export function furnish(garden: Garden, ground: (x: number, z: number) => number, low: boolean): THREE.Group {
  const MUD: P3 = [0.13, 0.085, 0.05], flat = rooted(MUD, 0, 24), all = new THREE.Group(), inPool = (k: () => number): [number, number] => { const u = (k() - 0.5) * 640; return [pondMid(u) + (k() - 0.5) * 250, POND.z + u]; }, inRiver = (k: () => number): [number, number] => { const z = lerp(RIVER.from - 100, RIVER.to + 60, k()); return [riverMid(z) + (k() - 0.5) * 420, z]; }; parts(flat);
  garden.add([6, 7, 8].map((s) => shaped(sprays(new Kit(low ? 0.4 : 1), s))), flat, low ? 70 : 300, [...beds(1211, { clumps: 260, each: [1, 3], apart: 12, size: [3, 11], at: inPool, ok: (x, z) => pondShape(x, z) < 0.1, tilt: 0.1 }), ...beds(1212, { clumps: 420, each: [1, 2], apart: 20, size: [5, 16], at: inRiver, tilt: 0.1 })], { far: 1, shadow: false });
  garden.add([shaped(mussel(new Kit(low ? 0.5 : 1.2)))], rooted(MUD, 0, 9), low ? 20 : 70, beds(1213, { clumps: 90, each: [2, 5], apart: 26, size: [8, 16], at: inRiver, tilt: 0.5 }), { far: 1, shadow: !low, id: 'archanodon' });
  // Bushes that the flood has reached stand along both sides of the river and the rim of the pool.
  const bush = [7, 8, 9].map((s) => shaped(aneurophyte(new Kit(low ? 0.4 : 0.9), s))), green = rooted(MUD, 1, 24); parts(green); garden.add(bush, green, low ? 40 : 110, [...beds(1214, { clumps: 130, each: [2, 4], apart: 24, size: [14, 52], at: (k) => { const z = lerp(RIVER.from - 100, RIVER.to + 60, k()), s = k() < 0.5 ? -1 : 1; return [riverMid(z) + s * (RIVER.half * (0.62 + 0.34 * k())), z]; }, tilt: 0.2 }), ...beds(1215, { clumps: 46, each: [2, 4], apart: 14, size: [8, 26], at: inPool, ok: (x, z) => { const s = pondShape(x, z); return s > -0.42 && s < 0.2 && BRANCHES.every((b) => Math.hypot(b.x - x, b.z - z) > 62); }, tilt: 0.16 })], { far: 1.4, shadow: !low, id: 'aneurophytes' });
  const r = rng(7377), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3(), C = new THREE.Color(), rock = new THREE.MeshStandardNodeMaterial({ roughness: 0.8 }), p = positionWorld as any, speck = (texture(mudTexture(256), p.xz.add(p.y).div(13)) as any).a; rock.colorNode = vec4((vec3 as any)(1, 1, 1).mul(speck.mul(1.1).add(0.4)), 1); rock.emissiveNode = vec3(0.02, 0.016, 0.01).mul(speck);
  // Gravel in bars along the bed, a stretch at a time, so that only what is near has to be drawn.
  const lean = new THREE.Quaternion(), slope = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const shapes = [1, 2].map((v) => { const lump = new THREE.IcosahedronGeometry(1, low ? 1 : 2); lump.deleteAttribute('uv'); lump.deleteAttribute('normal'); const g = mergeVertices(lump, 1e-3), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + v * 2) * Math.cos(z * 2.7 + v) + 0.09 * Math.sin(y * 5 + x * 4 + v); a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }), n = low ? 34 : 130; for (let s = 0; s < 14; s++) { const o = new THREE.InstancedMesh(shapes[s % 2], rock, n), from = RIVER.from - 60 + s * 296, bars = [0, 1, 2].map(() => ({ x: (r() - 0.5) * 330, z: from + r() * 296, r: 30 + r() * 60 })); for (let i = 0; i < n; i++) { const b = bars[i % 3], t = r() * TAU, f = Math.sqrt(r()) * b.r, z = b.z + Math.cos(t) * f * 2, x = riverMid(z) + b.x + Math.sin(t) * f, w = 1 + 7 * r() ** 4, tone = 0.06 + r() * 0.11; o.setMatrixAt(i, M.compose(at.set(x, Math.min(ground(x, z), (ground(x - w, z) + ground(x + w, z)) / 2, (ground(x, z - w) + ground(x, z + w)) / 2) - w * 0.34 - 0.3, z), q.setFromEuler(e.set(0, r() * TAU, (r() - 0.5) * 0.3)).premultiply(lean.setFromUnitVectors(UP, slope.set(ground(x - w, z) - ground(x + w, z), 2 * w, ground(x, z - w) - ground(x, z + w)).normalize())), size.set(w, w * (0.4 + r() * 0.25), w * (0.7 + r() * 0.3)))); o.setColorAt(i, r() < 0.3 ? C.setRGB(tone * 1.7, tone * 0.85, tone * 0.6) : C.setRGB(tone * 1.2, tone * 1.1, tone * 0.92)); } o.receiveShadow = true; o.castShadow = !low; o.computeBoundingSphere(); all.add(o); } return all;
}
