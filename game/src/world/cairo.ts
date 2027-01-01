import * as THREE from 'three/webgpu';
import { attribute, bool, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionGeometry, positionWorld, smoothstep, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import { damp, lerp, rng } from '../core/noise.ts';
import { parts } from '../core/veil.ts';
import { cairoFlock } from '../creature/cairo-fish.ts';
import type { Flock } from '../creature/kit.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import { bed, FALLEN, forkAt, gap, HEAPS, POSTS, rootAt, ROOTS, TREES, WAYS, WOOD } from '../game/drowned-wood.ts';
import type { Groenlandaspis } from '../game/groenlandaspis.ts';
import type { OpenAir } from './air.ts';
import type { Body } from './apart.ts';
import { aneurophyte, brush, crown, heap, places, sprays, stem } from './cairo-flora.ts';
import type { Local } from './community.ts';
import type { Obstacle } from './flora.ts';
import { beds, Garden, rooted, shaped } from './garden.ts';
import { bark } from './garnett.ts';
import { mussel, pieces } from './greenland-wild.ts';
import { fell } from './joggins.ts';
import { sprigTexture } from './cairo-litter.ts';
import { LITTER } from './joggins-litter.ts';
import { sheet, Tide } from './shore.ts';
import { Solids } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import type { Silt } from './water.ts';

/** The morning after the flood: the sun comes through the crowns onto water the colour of tea. The weather of one morning is ours. */
export const WOOD_AIR: OpenAir = {
  below: [0.03, 0.022, 0.01], level: [0.12, 0.095, 0.045], above: [0.4, 0.38, 0.24], haze: 0.004, sun: 0xffe6b4, sunlight: 6.4, sky: 0xb7cfc4, bounce: 0x6a4a26, skylight: 0.8, fill: 0.36,
  mirror: [[0.08, 0.055, 0.03], [0.34, 0.38, 0.28], [0.42, 0.52, 0.5]], exposure: 1.2, ripple: 0, shafts: 0, snow: [0.34, 0.27, 0.15], lamp: 0.6,
  air: { zenith: [0.1, 0.23, 0.36], horizon: [0.4, 0.48, 0.42], low: [0.2, 0.21, 0.13], sun: [-0.46, 0.74, 0.5], glow: 0.75, cloud: 0.26, haze: 0.00022, mist: { thick: 0.00032, high: 150, color: [0.5, 0.52, 0.4] }, water: { fade: [0.0031, 0.0043, 0.0098], color: [0.108, 0.092, 0.038] }, shade: 34, tall: 260, far: 7000, dapple: 120 },
};
const TAU = Math.PI * 2;
/** Silt and mud of the old forest floor under drowned leaves, with pale drifts of new sand where the flood ran. */
function ground(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), fine = size > 512, grain = mudTexture(size), mask = maskTexture(size), p = positionWorld.xz as any, y = (positionWorld as any).y, a = texture(grain, p.div(23)) as any, b = texture(grain, p.yx.div(71).add(0.37)) as any, k = texture(mask, p.div(170).add(0.2)) as any, big = texture(mask, p.yx.div(690).add(0.6)) as any, tone = a.a.mul(0.55).add(b.a.mul(0.45)).clamp(0, 1), above = y.add(k.r.sub(0.5).mul(3)), dry = smoothstep(2, 14, above), wet = smoothstep(9, 0, above).mul(smoothstep(-1, 0.5, above));
  const sand = smoothstep(0.53, 0.68, big.r.mul(0.6).add(k.g.mul(0.4)).add(smoothstep(-64, -84, y).mul(0.2))), green = smoothstep(0.55, 0.68, big.g.mul(0.5).add(k.b.mul(0.5))); let c: any = mix(vec3(0.05, 0.034, 0.02), vec3(0.235, 0.17, 0.1), smoothstep(0.25, 0.85, tone)); c = mix(c, mix(vec3(0.15, 0.108, 0.062), vec3(0.285, 0.22, 0.14), smoothstep(0.2, 0.9, tone)), sand); c = mix(c, vec3(0.075, 0.098, 0.024).mul(tone.add(0.45)), green.mul(0.6).mul(sand.oneMinus())); c = mix(c, vec3(0.06, 0.08, 0.02).mul(tone.add(0.5)), dry.mul(smoothstep(0.4, 0.6, k.b)).mul(0.8));
  const leaf = sprigTexture(1024), one = texture(leaf, p.div(LITTER * 0.8)) as any, two = texture(leaf, (vec2 as any)(p.x.mul(0.62).sub(p.y.mul(0.78)), p.x.mul(0.78).add(p.y.mul(0.62))).div(LITTER * 1.1).add(0.37)) as any, much = k.b.mul(0.6).add(big.b.mul(0.4)).sub(0.5).mul(2.4).add(0.5).mul(sand.mul(0.86).oneMinus()).clamp(0, 1), there = (q: any, more: number): any => smoothstep(much.add(more).oneMinus(), much.add(more).oneMinus().add(0.12), q.a).mul(smoothstep(0.1, 0.2, q.a)), on1 = there(one, 0), on2 = there(two, -0.08).mul(on1.oneMinus()) as any, dead = (q: any, old: any): any => mix(vec3(0.045, 0.028, 0.015), mix(vec3(0.2, 0.105, 0.045), vec3(0.3, 0.21, 0.11), old), q.r.mul(q.r).mul(0.85).add(q.r.mul(0.15))); c = mix(mix(c, dead(two, k.r).mul(0.75), on2), dead(one, k.g), on1).mul(wet.mul(0.5).oneMinus()).mul(b.b.mul(0.6).add(0.7));
  m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.07); m.roughnessNode = mix(float(0.95), float(0.4), wet); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(0.95).add(b.xy.sub(0.5).yx.mul(0.6)).add(fine ? (texture(grain, p.div(7.3)) as any).xy.sub(0.5).mul(0.6) : vec2(0, 0)).mul(on1.max(on2).mul(0.6).oneMinus()).add(one.yz.sub(0.5).mul(on1).mul(1.5)) as any; m.normalNode = cameraViewMatrix.mul(vec4((normalWorldGeometry as any).add((vec3 as any)(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const CAIRO_FLOOR: Floor = { size: 900, cells: 450, deep: 1.4, heap: 0.7, height: bed, material: ground, span: 6200, coarse: 24 };

/** The stem of Eospermatopteris: no bark, but strands that run up it side by side, over a foot wrapped in the stubs of thin roots. */
function strands(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.88 }), g = positionGeometry as any, w = positionWorld as any, turn = g.x.atan(g.z) as any, N = mudTexture(size), off = w.sub(cameraPosition).length(), near = smoothstep(800, 90, off), one = texture(N, vec2(turn.mul(1.9), w.y.div(150))) as any, two = texture(N, vec2(turn.mul(6.4).add(w.y.div(160)), w.y.div(85))) as any, v = turn.mul(34 / TAU).add(one.r.sub(0.5).mul(2.2)).add(w.y.div(90)), rib = v.fract().sub(0.5), high = rib.mul(TAU).cos().mul(0.5).add(0.5), foot = smoothstep(70, -20, w.y), tone = one.a.mul(0.5).add(two.a.mul(0.5)), stubs = smoothstep(0.58, 0.7, two.b.mul(0.6).add(one.g.mul(0.4))).mul(foot);
  let c: any = mix(vec3(0.07, 0.05, 0.026), vec3(0.34, 0.26, 0.14), smoothstep(0.25, 0.85, tone)); c = c.mul(mix(float(0.8), high.pow(0.6).mul(0.85).add(0.3), near)); c = mix(c, vec3(0.13, 0.16, 0.05).mul(tone.add(0.4)), smoothstep(0.5, 0.66, one.g).mul(0.45)); c = mix(c, vec3(0.045, 0.03, 0.018), stubs.mul(0.7)).mul(mix(float(0.66), float(1), smoothstep(-2, 22, w.y))); m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.05);
  const n = normalWorldGeometry as any, side = (vec3 as any)(n.z, 0, n.x.negate()); m.normalNode = cameraViewMatrix.mul(vec4(n.add(side.mul(rib.mul(TAU).sin().mul(0.6).add(two.x.sub(0.5))).mul(near)).add((vec3 as any)(0, two.y.sub(0.5).mul(near).mul(0.8), 0)).normalize(), 0)).xyz.normalize(); parts(m); return m;
}
/** A heap of leaves: the same sprays as on the ground, and looser ones that stick up out of it. */
function mound(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, side: THREE.DoubleSide }), w = positionWorld as any, t = (attribute('tint', 'vec4') as any), leaf = sprigTexture(1024), one = texture(leaf, w.xz.add(w.y.mul(0.4)).div(LITTER * 0.7)) as any, two = texture(leaf, w.zx.add(w.y.mul(0.5)).div(LITTER * 0.52).add(0.3)) as any, top = one.a.greaterThan(0.25) as any, q = mix(two, one, (float as any)(top)) as any, lay = mix(vec3(0.03, 0.019, 0.011), vec3(0.25, 0.145, 0.066), q.r.mul(q.r)).mul(smoothstep(0.02, 0.2, q.a).mul(0.7).add(0.3)), loose = t.w.greaterThan(0.1) as any, c = mix(lay, t.xyz, (float as any)(loose)) as any;
  m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.05); m.normalNode = cameraViewMatrix.mul(vec4((normalWorldGeometry as any).add((vec3 as any)(q.y.sub(0.5), 0, q.z.sub(0.5)).mul((float as any)(loose).oneMinus()).mul(1.2)).normalize(), 0)).xyz.normalize(); return m;
}
/** Wood and root that stands or lies anywhere: its grain follows the place in the world. */
function timber(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, side: THREE.DoubleSide }), w = positionWorld as any, N = mudTexture(size), up = (normalWorldGeometry as any).y.abs(), on = (s: number): any => mix(texture(N, (vec2 as any)(w.x.mul(0.8).add(w.z.mul(0.6)), w.y.mul(1.3)).div(s)), texture(N, w.xz.div(s)), smoothstep(0.35, 0.75, up)), a = on(19), b = on(6.1), c = mix(vec3(0.045, 0.03, 0.02), vec3(0.3, 0.215, 0.135), smoothstep(0.28, 0.88, a.a.mul(0.55).add(b.a.mul(0.5)))).mul((attribute('tint', 'vec4') as any).x) as any; m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.05);
  m.normalNode = cameraViewMatrix.mul(vec4((normalWorldGeometry as any).add((vec3 as any)(b.x.sub(0.5), 0, b.y.sub(0.5)).mul(0.9)).normalize(), 0)).xyz.normalize(); parts(m); return m;
}

/** Everybody in the flooded wood besides the player. The rules in `groenlandaspis.ts` say where they are, and this draws them. */
export class CairoCompany implements Company {
  readonly root = new THREE.Group(); rules: Groenlandaspis | null = null; readonly tide: Tide; private shark: Flock; private fish: Flock; private shrimps: Flock; private crawlers: Flock; private heaps: THREE.InstancedMesh; private full = HEAPS.map(() => 1); private beat = 0; private clock = 0; private silt: Silt; private beats: number[]; private lean = 0;
  constructor(terrain: Terrain, tide: Tide, silt: Silt, low: boolean) {
    this.tide = tide; this.silt = silt; this.ground = terrain; const D = low ? 0.5 : 1.2; this.shark = cairoFlock('portalodus', 1, low ? 0.8 : 1.6); this.fish = cairoFlock('cairo-acanthodian', 24, D); this.shrimps = cairoFlock('clam-shrimp', 24, D); this.crawlers = cairoFlock('cairo-crawler', 10, D); this.beats = Array.from({ length: 24 }, (_, i) => i);
    const stuff = mound(); this.heaps = new THREE.InstancedMesh(shaped(heap(new Kit(low ? 0.49 : 1), 1)), stuff, HEAPS.length); this.heaps.geometry.setAttribute('grow', new THREE.BufferAttribute(new Float32Array(this.heaps.geometry.attributes.position.count).fill(1.0006), 1)); this.heaps.frustumCulled = false; this.heaps.receiveShadow = true; this.heaps.castShadow = !low; for (const f of [this.shark, this.fish, this.shrimps, this.crawlers]) this.root.add(f.mesh); this.root.add(this.heaps); this.pile();
  }
  private ground: Terrain; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private s = new THREE.Vector3();
  private pile(): void { HEAPS.forEach((h, i) => { const u = this.full[i]; this.heaps.setMatrixAt(i, this.M.compose(this.at.set(h.x, bed(h.x, h.z) - 0.6, h.z), this.q.setFromEuler(this.e.set(0, i * 2.1, 0)), this.s.set(h.r * lerp(1.16, 1, u), h.r * lerp(0.3, 1.05, u), h.r * lerp(1.16, 1, u)))); }); this.heaps.instanceMatrix.needsUpdate = true; }
  *all(): Generator<Local> {
    const R = this.rules; if (!R) return; const s = R.shark, m = R.me; yield { id: 'portalodus', x: s.x, y: s.y, z: s.z, length: s.length }; for (const f of R.fish.fish) if (f.gone <= 0) yield { id: 'cairo-acanthodian', x: f.x, y: f.y, z: f.z, length: f.length }; for (const q of R.morsels) yield { id: q.kind === 'shrimp' ? 'clam-shrimp' : 'cairo-crawler', x: q.x, y: q.y, z: q.z, length: q.length };
    for (const t of TREES) if (Math.hypot(t.x - m.x, t.z - m.z) < 150) yield { id: t.kind, x: t.x, y: this.ground.height(t.x, t.z), z: t.z, length: t.r * 2 };
  }
  puff(x: number, y: number, z: number, size: number, thick = 1): void { this.silt.puff(x, y, z, size, thick); }
  gather(): void { this.full.fill(1); for (const f of [this.shark, this.fish, this.shrimps, this.crawlers]) for (let i = 0; i < 24; i++) f.moved(i); } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  update(dt: number): void {
    const R = this.rules; if (!R) return; this.clock += dt; this.tide.update(dt); const s = R.shark, v = Math.abs(s.speed) / s.length, dazed = s.mood === 'dazed', aim = s.mood === 'aim';
    // Before a rush it draws its body into a bend; after hitting a trunk it hangs there, half on its side.
    this.beat += dt * (2.2 + 5.2 * Math.min(4, v)) * (dazed ? 0.3 : aim ? 0.4 : 1); this.lean = damp(this.lean, dazed ? 0.75 : 0, 3, dt); this.shark.set(0, s, s.length, s.yaw, dazed ? -0.16 : 0, this.beat, dazed ? 0.25 : Math.min(1.5, 0.45 + 0.5 * v), s.jaw, s.turn * 0.45 + (aim ? 0.55 * Math.sin(this.clock * 9) : 0), this.lean + s.turn * 0.12);
    R.fish.fish.forEach((f, i) => { this.beats[i] += dt * (4 + f.speed * 0.5); this.fish.set(i, f, f.gone > 0 ? 0 : f.length, f.yaw, 0, this.beats[i], Math.min(1.5, 0.5 + f.speed / f.length * 0.3), 0, f.turn * 0.3, 0); });
    let a = 0, b = 0; for (const q of R.morsels) { const grow = Math.min(1, q.age * 5) * Math.min(1, (22 - q.age) * 1.5); if (q.kind === 'shrimp') { if (a < 24) this.shrimps.set(a++, q, q.length * 1.35 * grow, q.yaw, 0.2 * Math.sin(q.seed + q.age * 3), q.age * 13 + q.seed, 1); } else if (b < 10) this.crawlers.set(b++, q, q.length * 1.35 * grow, q.yaw, 0.3 * Math.sin(q.seed + q.age), q.age * 5, 0.9, 0, 0, 0.5 * Math.sin(q.age * 1.3)); } const none = { x: 0, y: 0, z: 0 }; for (; a < 24; a++) this.shrimps.set(a, none, 0, 0, 0, 0, 0); for (; b < 10; b++) this.crawlers.set(b, none, 0, 0, 0, 0, 0);
    let moved = false; R.stores.forEach((o, i) => { const want = o.left > 0 ? 1 - 0.35 * Math.min(1, o.dug) : 0, is = damp(this.full[i], want, want > this.full[i] ? 0.35 : 6, dt); if (Math.abs(is - this.full[i]) > 1e-4) moved = true; this.full[i] = is; }); if (moved) this.pile();
  }
}

export function buildCairo(terrain: Terrain, silt: Silt, density: number, tex: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: CairoCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void } {
  const low = density < 1, group = new THREE.Group(), surface = sheet({ span: 7000, ripple: 7, deep: [0.03, 0.021, 0.008], rough: 0.34, soft: true, clear: 260, woods: true }, tex), tide = new Tide(terrain, 0, surface), company = new CairoCompany(terrain, tide, silt, low), garden = new Garden(terrain), MUD: P3 = [0.13, 0.085, 0.05], T = low ? 256 : 512; group.add(surface);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), one = new THREE.Vector3(), r = rng(3850), D = low ? 0.4 : 1;
  // The trees one can touch, and the same two kinds on and on behind them, all with their feet in the water.
  type Tree = { x: number; z: number; r: number; tall: number; kind: string }; const far: Tree[] = []; for (let i = 0; far.length < (low ? 110 : 230) && i < 9000; i++) { const a = r() * TAU, d = WOOD + 130 + 2300 * r() ** 1.35, x = Math.sin(a) * d, z = Math.cos(a) * d; if (far.some((t) => Math.hypot(t.x - x, t.z - z) < 150)) continue; const palm = r() < 0.34; far.push({ x, z, r: palm ? 26 + r() * 9 : 15 + r() * 11, tall: palm ? 640 + r() * 260 : 1150 + r() * 850, kind: palm ? 'eospermatopteris' : 'archaeopteris' }); }
  const leaf = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; 
  // Each strap of a spray is cut into two rows of small leaves near by. Far off it stays whole, or it would flicker.
  { const U = uv() as any, across = U.y.sub(0.5).abs().mul(2), row = U.x.mul(13).sub(across.mul(0.9)).fract().sub(0.5).abs().mul(2), near = smoothstep(2400, 1300, (positionWorld as any).sub(cameraPosition).length()), leafy = (attribute('tint', 'vec4') as any).w.greaterThan(0.5); leaf.maskNode = leafy.not().or(row.mul(near).lessThan(across.pow(0.7).mul(0.35).add(0.6).mul(smoothstep(1.05, 0.7, across)).add(smoothstep(0.1, 0.06, across)))); leaf.maskShadowNode = bool(true); }
  leaf.colorNode = vec4(tint.mul(1.1), 1); leaf.emissiveNode = tint.mul(0.3); // light comes through them from above
  const twigs = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, side: THREE.DoubleSide }); twigs.colorNode = vec4(tint.mul(1.1), 1); twigs.emissiveNode = tint.mul(0.3); for (const kind of ['archaeopteris', 'eospermatopteris']) { const palm = kind === 'eospermatopteris', skin = palm ? strands(T) : bark(T, false, -3), grown = (detail: number, s: number) => { const k = new Kit(detail), g = shaped((palm ? brush : crown)(k, s)); return palm ? g : places(g, k); }, tops = [0, 1, 2].map((s) => grown(low ? 0.4 : 1, s + 1)), thin = low ? tops : [0, 1].map((s) => grown(0.4, s + 4));
    for (const [list, shape, leaves, close] of [[TREES as Tree[], stem(low, palm), tops, true], [far, stem(true, palm), thin, false]] as const) { const own = list.filter((t) => t.kind === kind), turn = own.map(() => r() * TAU), o = new THREE.InstancedMesh(shape, skin, own.length), foot = (t: Tree) => bed(t.x, t.z) - 6; own.forEach((t, i) => o.setMatrixAt(i, M.compose(at.set(t.x, foot(t), t.z), q.setFromEuler(e.set(0, turn[i], 0)), one.set(t.r, t.tall, t.r)))); o.castShadow = close; o.receiveShadow = true; group.add(pieces(o, close ? 700 : 1700));
      leaves.forEach((g, f) => { const mine = own.map((t, i) => ({ t, i })).filter((w) => w.i % leaves.length === f); if (!mine.length) return; const c = new THREE.InstancedMesh(g, palm ? twigs : leaf, mine.length); mine.forEach(({ t, i }, n) => c.setMatrixAt(n, M.compose(at.set(t.x, foot(t), t.z), q.setFromEuler(e.set(0, turn[i], 0)), one.setScalar(t.tall)))); c.castShadow = close && !low; group.add(pieces(c, close ? 700 : 1700)); }); } }
  // The roots of Archaeopteris run far out along the ground and fork; those of the other tree are thin and short, and stand round its foot.
  const wood = timber(T); { const k = new Kit(low ? 0.5 : 1); const P = (p: { x: number; y: number; z: number }): P3 => [p.x, p.y, p.z]; for (const o of ROOTS) { const n = 9; k.tube(Array.from({ length: n }, (_, i) => P(rootAt(o, i / (n - 1)))), (s) => rootAt(o, s).r * (1 + 0.06 * Math.sin(s * 40)), { color: [1, 1, 1] }, low ? 34 : 26, low ? 18 : 12); for (const e of [-1, 1]) k.tube([0, 0.35, 0.7, 1].map((u) => P(forkAt(o, e, u))), (u) => forkAt(o, e, u).r, { color: [0.9, 0.9, 0.9] }, 14, low ? 16 : 9); }
    for (const t of TREES) if (t.kind === 'eospermatopteris') for (let i = 0; i < (low ? 60 : 130); i++) { const a = i * 2.399, L = 12 + 26 * r(), f = (u: number): P3 => { const d = t.r * 0.9 + L * u, x = t.x + Math.sin(a + 0.3 * u * Math.sin(i)) * d, z = t.z + Math.cos(a + 0.3 * u * Math.sin(i)) * d; return [x, bed(x, z) + lerp(0.6 + 3.6 * ((i * 0.37) % 1), -1.3, u ** 0.7) + 0.8 * Math.sin(u * 7 + i), z]; }; k.tube([f(0), f(0.5), f(1)], (u) => 0.62 * (1.1 - 0.6 * u), { color: [0.7, 0.62, 0.5] }, low ? 10 : 6, low ? 10 : 5); }
    const m = new THREE.Mesh(shaped(k), wood); m.receiveShadow = true; m.castShadow = !low; group.add(m); }
  // The trunks that the flood has thrown down: solid wood, so both ends are closed.
  const lying = bark(T, true); for (const l of FALLEN) { const long = Math.hypot(l.x2 - l.x, l.z2 - l.z) + l.r, yaw = Math.atan2(l.x2 - l.x, l.z2 - l.z), x = (l.x + l.x2) / 2, z = (l.z + l.z2) / 2, y = -l.r * 0.36, m = new THREE.Mesh(fell(long, l.r, low), lying); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; group.add(m); for (const s of [-1, 1]) { const k = new Kit(1).surface(7, 26, (u, v) => { const a = v * TAU * s, R = l.r * (s < 0 ? 0.97 : 0.86) * u; return [Math.cos(a) * R, Math.sin(a) * R, 1.6 * Math.sin(u * 9 + a * 3) * (1 - u)]; }, { color: (u) => { const c = 0.75 + 0.4 * Math.sin(u * 34); return [c, c, c]; } }), d = new THREE.Mesh(shaped(k), wood); d.position.set(x + Math.sin(yaw) * s * (long / 2 - 9), y, z + Math.cos(yaw) * s * (long / 2 - 9)); d.rotation.y = yaw; group.add(d); } }

  // Drowned bushes between the trunks, never in the open lanes; thicker where the ground comes up out of the water.
  const clear = (x: number, z: number, room: number) => POSTS.every((p) => gap(p, x, z) > room) && HEAPS.every((h) => Math.hypot(h.x - x, h.z - z) > h.r + 14), lane = (x: number, z: number) => Math.min(...WAYS.map((w) => Math.hypot(w.x - x, w.z - z))), all = (R: number) => (k: () => number): [number, number] => { const a = k() * TAU, d = Math.sqrt(k()) * R; return [Math.sin(a) * d, Math.cos(a) * d]; }, soft = (give: number) => { const m = rooted(MUD, give, 24); parts(m); return m; };
  const bush = [1, 2, 3].map((s) => shaped(aneurophyte(new Kit(D), s))); garden.add(bush, soft(1), low ? 46 : 130, beds(1201, { clumps: 74, each: [2, 5], apart: 30, size: [20, 78], at: all(WOOD + 150), ok: (x, z) => clear(x, z, 16) && lane(x, z) > 85, tilt: 0.16 }), { far: 1.6, shadow: !low, id: 'aneurophytes' });
  garden.add([4, 5].map((s) => shaped(aneurophyte(new Kit(low ? 0.3 : 0.6), s))), soft(0.5), low ? 40 : 130, beds(1202, { clumps: 90, each: [2, 5], apart: 70, size: [70, 190], at: (k) => [-820 - k() * 900, (k() - 0.5) * 2600] }), { far: 3.2, shadow: false });
  const flat = soft(0), litter = [1, 2, 3].map((s) => shaped(sprays(new Kit(low ? 0.4 : 1), s))); garden.add(litter, flat, low ? 90 : 420, beds(1203, { clumps: 900, each: [1, 3], apart: 22, size: [7, 22], at: all(WOOD + 100), ok: (x, z) => clear(x, z, 3), tilt: 0.1 }), { far: 0.8, shadow: false });
  garden.add([shaped(mussel(new Kit(D)))], flat, low ? 16 : 60, beds(1204, { clumps: 22, each: [2, 5], apart: 30, size: [8, 17], at: (k) => { const z = (k() - 0.5) * 1300; return [395 + 90 * Math.sin(z / 300) + (k() - 0.5) * 130, z]; }, ok: (x, z) => clear(x, z, 8), tilt: 0.5 }), { far: 1, shadow: !low, id: 'archanodon' });
  // Leaves that the flood has shaken down drift on the water, most of them caught against the trunks.
  { const n = low ? 60 : 170, float_ = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }); float_.colorNode = vec4(tint.mul(1.5).add(vec3(0.015, 0.03, 0)), 1); float_.emissiveNode = tint.mul(0.12); litter.forEach((g, f) => { const own = Array.from({ length: Math.floor(n / 3) }, (_, i) => { const t = TREES[(i + f) % TREES.length], a = r() * TAU, d = i % 3 ? t.r + 3 + 46 * r() ** 2 : 80 + 260 * r(); return { x: t.x + Math.sin(a) * d, z: t.z + Math.cos(a) * d, size: 6 + 11 * r() }; }).filter((s) => POSTS.every((p) => gap(p, s.x, s.z) > 2)), o = new THREE.InstancedMesh(g, float_, own.length); own.forEach((s, i) => o.setMatrixAt(i, M.compose(at.set(s.x, 0.12, s.z), q.setFromEuler(e.set(0, r() * TAU, 0)), one.set(s.size, s.size * 0.4, s.size)))); group.add(pieces(o, 800)); }); }
  group.add(garden.group); return { group, obstacles: [], solids: new Solids(), company, garden, update(eye, me) { garden.update(eye, me, Math.min(900, 230 + 60 * me.scale)); } };
}
