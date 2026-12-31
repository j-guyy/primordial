import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Fish, FishHide, type FishKind } from '../creature/greenland-fish.ts';
import { Limbed, LimbedHide } from '../creature/greenland-limbed.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import { brink, FULL, HOLLOWS, plain, PLAIN, type Flood } from '../game/flood.ts';
import { COAT, FISH } from '../periods/greenland-models.ts';
import type { OpenAir } from './air.ts';
import type { Body } from './apart.ts';
import type { Local } from './community.ts';
import { lookThrough } from './coral.ts';
import { crackTexture } from './flats.ts';
import type { Obstacle } from './flora.ts';
import { beds, Garden, rooted, shaped } from './garden.ts';
import { sheet, Tide } from './shore.ts';
import { Solids } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { TIDE } from './tide.ts';
import type { Silt } from './water.ts';

/** Late in the afternoon after a flood: warm light, tall clouds, and a river brown with mud. The weather of one afternoon is ours; that the land had wet and dry seasons is read from its soils. */
export const RIVER_AIR: OpenAir = {
  below: [0.03, 0.026, 0.016], level: [0.12, 0.1, 0.06], above: [0.42, 0.4, 0.3], haze: 0.004, sun: 0xffe3b8, sunlight: 5.6, sky: 0xa9c6e4, bounce: 0x8a5f42, skylight: 0.42, fill: 0.22,
  mirror: [[0.12, 0.08, 0.05], [0.42, 0.46, 0.5], [0.5, 0.68, 0.95]], exposure: 0.9, ripple: 0, shafts: 0, snow: [0.32, 0.26, 0.17], lamp: 0.6,
  air: { zenith: [0.05, 0.16, 0.42], horizon: [0.4, 0.52, 0.64], low: [0.26, 0.25, 0.2], sun: [-0.62, 0.52, 0.5], glow: 0.8, cloud: 0.34, haze: 0.00005, mist: { thick: 0.00007, high: 120, color: [0.5, 0.52, 0.52] }, water: { fade: [0.0085, 0.0105, 0.0175], color: [0.115, 0.082, 0.042] }, shade: 34, tall: 200, far: 8000 },
};
/** Red-brown mud: dark and shining where the water has just left it, rippled in the shallows, and cracked into plates where the sun has been on it for days. */
function mud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), crack = crackTexture(512), p = positionWorld.xz, y = (positionWorld as any).y, a = texture(grain, p.div(53)) as any, b = texture(grain, p.yx.div(131).add(0.37)) as any, c = texture(grain, p.div(377).add(0.2)) as any, big = texture(mask, p.div(1300)) as any, mid = texture(mask, p.yx.div(260).add(0.31)) as any, k = texture(crack, p.div(210).add(a.xy.sub(0.5).mul(0.012))) as any;
  const above = y.sub(TIDE.level).add(mid.r.sub(0.5).mul(4)), under = smoothstep(0.6, -1.5, above), damp_ = smoothstep(15, 1.5, above), old = smoothstep(7, 19, y.add(big.g.sub(0.5).mul(9))).mul(under.oneMinus()), dug = smoothstep(0.1, 1.2, attribute('dug', 'float') as any);
  const tone = a.a.mul(0.4).add(b.a.mul(0.38)).add(c.a.mul(0.3)), pale = mix(vec3(0.13, 0.07, 0.042), vec3(0.36, 0.215, 0.13), smoothstep(0.28, 0.86, tone)), wet = mix(vec3(0.04, 0.023, 0.014), vec3(0.135, 0.078, 0.047), smoothstep(0.25, 0.9, tone)), slime = smoothstep(0.56, 0.7, mid.g.add(b.a.sub(0.5).mul(0.4))).mul(smoothstep(11, 2, above)).mul(0.62), plate = smoothstep(0.03, 0.2, k.r), edge = mix(float(1), plate.mul(0.72).add(0.28), old);
  const base = mix(mix(pale.mul(k.a.mul(0.3).mul(old).add(0.88)), wet, damp_), vec3(0.045, 0.065, 0.016).mul(a.a.add(0.5)), slime) as any; m.colorNode = vec4(mix(base.mul(edge), vec3(0.06, 0.04, 0.03), dug.mul(0.65)).mul(c.b.sub(0.5).mul(0.7).add(1)), 1);
  m.roughnessNode = mix(float(0.96), mix(float(0.42), float(0.72), a.a), damp_.mul(under.oneMinus())).max(slime.mul(0.4)); m.metalness = 0;
  // Ripple marks run along the shore, where the last of the water rocked to and fro.
  const run = p.x.add(p.y.mul(0.043).sin().mul(5)).add(p.y.mul(0.017).add(1.3).sin().mul(11)).add(mid.r.sub(0.5).mul(3)).mul(0.62), marks = smoothstep(0.42, 0.62, big.r.add(mid.b.sub(0.5).mul(0.4))).mul(smoothstep(16, 4, above)), bump = a.xy.sub(0.5).mul(mix(float(0.95), float(0.5), damp_)).add(b.xy.sub(0.5).yx.mul(0.65)).add(c.xy.sub(0.5).mul(0.4)).add((vec3 as any)((run as any).sin().mul(marks).mul(0.2), 0, 0).xz).add(k.gb.sub(0.5).mul(smoothstep(0.22, 0.02, k.r)).mul(old).mul(-1.5)) as any;
  m.normalNode = cameraViewMatrix.mul(vec4((normalWorldGeometry as any).add((vec3 as any)(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const GREENLAND_FLOOR: Floor = { size: 1200, cells: 480, deep: 2.2, heap: 1.2, height: plain, material: mud, span: 7200, coarse: 26 };

const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Rhacophyton, a plant as old as ferns and unlike any today: a bush of arching stems whose side branches fork again and again, without real leaves. */
function rhacophyton(k: Kit, seed: number, fronds = 9): Kit {
  const r = rng(seed * 31 + 7), dark: P3 = [0.075, 0.12, 0.03], lit: P3 = [0.24, 0.31, 0.075], old: P3 = [0.33, 0.21, 0.085];
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.399 + r() * 0.5, tall = 0.6 + r() * 0.42, out = 0.42 + r() * 0.42, dry = r() < 0.2 ? 1 : 0, at = (t: number): P3 => [Math.sin(a) * out * (0.1 + t ** 1.35), tall * Math.sin(t * 1.95) ** 0.9 * (1 - 0.12 * t), Math.cos(a) * out * (0.1 + t ** 1.35)]; at(0); const way = (t: number): P3 => (t <= 0 ? [Math.sin(a) * 0.04, -0.03, Math.cos(a) * 0.04] : at(t)); k.tube([0, 0.25, 0.5, 0.75, 1].map(way), (t) => 0.0125 * (1 - 0.8 * t), { color: (t) => mix3([0.2, 0.13, 0.06], dry ? old : dark, t) }, 7, 4);
    const n = 9; for (let j = 0; j < n; j++) for (const s of [-1, 1]) { const t = 0.22 + 0.76 * (j + (s > 0 ? 0.45 : 0)) / n, c = way(t), l = 0.21 * Math.sin(Math.PI * (0.22 + 0.7 * t)) * (0.85 + r() * 0.3), b = a + s * (1.1 + 0.2 * r()), tint = mix3(mix3(dark, lit, r() * 0.8 + 0.1), old, dry * 0.8 + r() * 0.12);
      for (const [f, w] of [[-0.34, 0.75], [0.02, 1], [0.36, 0.72]]) { const d = b + f * s, e: P3 = [c[0] + Math.sin(d) * l * w, c[1] - 0.05 * l + (r() - 0.6) * 0.07, c[2] + Math.cos(d) * l * w], q = 0.011, nx = Math.cos(d) * q, nz = -Math.sin(d) * q; k.blade([[c[0] - nx * 0.4, c[1], c[2] - nz * 0.4], [c[0] + nx * 0.4, c[1], c[2] + nz * 0.4]], [[e[0] - nx, e[1], e[2] - nz], [e[0] + nx, e[1], e[2] + nz]], { color: (u) => mix3(dark, tint, 0.3 + 0.7 * u), thin: 0.6 }, 0.014, 2, 2, 0); } }
  } return k;
}
/** A clubmoss as tall as a child, forking near its top, with narrow leaves all the way up. */
function clubmoss(k: Kit, seed: number): Kit {
  const r = rng(seed * 17 + 3), stem = (from: P3, to: P3, w0: number, w1: number, leaves: number): void => {
    const bend: P3 = [(from[0] + to[0]) / 2 + (r() - 0.5) * 0.03, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + (r() - 0.5) * 0.03]; k.tube([from, bend, to], (t) => lerp(w0, w1, t), { color: (u, v) => mix3([0.16, 0.12, 0.065], [0.17, 0.2, 0.065], u + 0.2 * Math.sin(v * 25 + u * 60)) }, 8, 6);
    for (let i = 0; i < leaves; i++) { const t = (i + 0.5) / leaves, a = i * 2.399, y = lerp(from[1], to[1], t), x = lerp(from[0], to[0], t), z = lerp(from[2], to[2], t), l = 0.062 * (0.8 + 0.5 * r()), s = Math.sin(a), c = Math.cos(a), q = 0.0055, dry = r() < 0.1; k.blade([[x + c * q, y, z - s * q], [x - c * q, y, z + s * q]], [[x + s * l + c * q * 0.2, y + l * (0.25 + 0.75 * t), z + c * l - s * q * 0.2], [x + s * l - c * q * 0.2, y + l * (0.25 + 0.75 * t), z + c * l + s * q * 0.2]], { color: dry ? [0.32, 0.22, 0.08] : mix3([0.09, 0.14, 0.035], [0.25, 0.33, 0.1], r()), thin: 0.5 }, 0.01, 2, 2, 0); } };
  stem([0, -0.04, 0], [0.02, 0.6, 0.01], 0.021, 0.014, 46); const a = r() * TAU; for (const s of [0, 1]) { const b = a + s * 2.8; stem([0.02, 0.6, 0.01], [0.02 + Math.sin(b) * 0.1, 0.97 - s * 0.1, 0.01 + Math.cos(b) * 0.1], 0.013, 0.007, 30); } return k;
}
/** Archaeopteris, the first tall tree with real wood: a straight trunk and flat sprays of small leaves in rings. */
function tree(k: Kit, seed: number): Kit {
  const r = rng(seed * 13 + 1); k.tube([[0, -0.03, 0], [0.008, 0.4, 0.004], [0, 1, 0]], (t) => 0.0125 * (1 - 0.86 * t) + 0.007 * Math.exp(-t * 34), { color: (u, v) => mix3([0.17, 0.115, 0.075], [0.28, 0.2, 0.135], 0.5 + 0.5 * Math.sin(v * 44 + Math.sin(u * 30))) }, 9, 8);
  // Each bough is a flat spray: a thin stem with a row of leafy side shoots down either side, hanging a little at the tip.
  for (let i = 0; i < 64; i++) { const t = i / 64, y = 0.2 + 0.8 * t ** 0.9, a = i * 2.399 + r() * 0.5, l = 0.25 * (1 - t * 0.8) * (0.75 + r() * 0.5) * Math.min(1, 0.6 + t * 3), s = Math.sin(a), c = Math.cos(a), lift = 0.1 + 0.4 * t, n = 7, dark: P3 = [0.022, 0.045, 0.012], lit = mix3([0.05, 0.1, 0.022], [0.14, 0.2, 0.045], r() * (0.4 + 0.6 * t)), at = (u: number, w = 0): P3 => [s * l * u + c * w, y + l * (lift * u - (0.62 - 0.25 * t) * u * u) - Math.abs(w) * 0.35, c * l * u - s * w];
    k.tube([at(0), at(0.5), at(1)], (u) => 0.0032 * (1 - 0.8 * u), { color: [0.12, 0.08, 0.05] }, 3, 3);
    for (let j = 0; j < n; j++) for (const w of [-1, 1]) { const u = 0.16 + 0.84 * (j + (w > 0 ? 0.5 : 0)) / n, reach = l * 0.36 * Math.sin(Math.PI * (0.16 + 0.76 * u)) * (0.8 + r() * 0.4), q = l * 0.052, b0 = at(u - 0.05), b1 = at(u + 0.05), e0 = at(u + 0.2 - q / l, w * reach), e1 = at(u + 0.2 + q / l * 0.4, w * reach), droop = r() * 0.05 * l; e0[1] -= droop; e1[1] -= droop; k.blade([b0, b1], [e0, e1], { color: (v) => mix3(dark, lit, 0.25 + 0.75 * v), thin: 0.6 }, 0.012, 2, 2, 0); } }
  return k;
}
/** A trunk that the flood brought down, with stubs of its branches. */
function log(k: Kit, seed: number): Kit {
  const r = rng(seed * 11 + 5), ridge = (u: number, v: number) => Math.sin(v * TAU * 11 + 2.2 * Math.sin(u * 19 + v * 6)) * 0.5 + 0.5, bark = (u: number, v: number): P3 => mix3([0.03, 0.021, 0.014], [0.17, 0.12, 0.08], ridge(u, v) ** 1.4 * (0.65 + 0.35 * Math.sin(u * 13 + v * 9))), wide = (t: number, v: number) => 0.044 * (1 - 0.45 * t) * (1 + 0.5 * Math.exp(-t * 13)) * (1 + 0.075 * (ridge(t, v) - 0.5)) * (1 + 0.05 * Math.sin(t * 17));
  // Lying half sunk, slightly bent, with one end torn to splinters and the other a broken stump of roots.
  const mid = (t: number): P3 => [0.03 * Math.sin(t * 3.4 + seed), 0.018 + 0.014 * t, t - 0.5]; k.surface(34, 44, (u, v) => { const c = mid(u), a = v * TAU, w = wide(u, v), torn = u > 0.94 ? 0.05 * (0.5 + 0.5 * Math.sin(v * TAU * 5 + seed)) * ((u - 0.94) / 0.06) : u < 0.04 ? -0.03 * (0.5 + 0.5 * Math.sin(v * TAU * 4)) * (1 - u / 0.04) : 0; return [c[0] + Math.cos(a) * w, c[1] + Math.sin(a) * w, c[2] + torn]; }, { color: bark });
  for (const e of [0.03, 0.95]) k.surface(5, 20, (u, v) => { const c = mid(e), a = v * TAU, w = wide(e, v) * 0.98 * u; return [c[0] + Math.cos(a) * w, c[1] + Math.sin(a) * w, c[2] + (e < 0.5 ? 1 : -1) * 0.012 * (1 - u) + 0.006 * Math.sin(u * 20)]; }, { color: (u) => mix3([0.2, 0.13, 0.075], [0.09, 0.055, 0.033], 0.5 + 0.5 * Math.sin(u * 28)) });
  for (let i = 0; i < 6; i++) { const u = 0.3 + i * 0.11, a = r() * 2.4 - 1.2, l = 0.045 + r() * (i % 3 === 0 ? 0.13 : 0.03), c = mid(u); k.tube([c, [c[0] + Math.sin(a) * l * 0.7, c[1] + Math.cos(a) * l * 0.62, c[2] + l * 0.3], [c[0] + Math.sin(a) * l * 1.1, c[1] + Math.cos(a) * l, c[2] + l * 0.75]], (t) => 0.0105 * (1 - 0.55 * t), { color: bark }, 6, 7); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * 0.4, l = 0.06 + r() * 0.05, c = mid(0.02); k.tube([[c[0], c[1], c[2] + 0.03], [c[0] + Math.cos(a) * l * 0.6, c[1] + Math.sin(a) * l * 0.6, c[2] - 0.012], [c[0] + Math.cos(a) * l, c[1] + Math.sin(a) * l - 0.012, c[2] - 0.03 - r() * 0.03]], (t) => 0.013 * (1 - 0.8 * t), { color: bark }, 5, 6); } return k;
}

/** Everybody on the plain besides the player. The rules in `flood.ts` say where they are, and this draws them. */
export class PlainCompany implements Company {
  readonly root = new THREE.Group(); flood: Flood | null = null; /** Splashes and wakes on the water: where, how old, how wide. */ readonly tide: Tide; private kin: Limbed; private kinHerd: Herd; private hunter: Fish; private hunterHerd: Herd; private shoals: { kind: FishKind; herd: Herd; fish: Fish[] }[]; private ground: Terrain; private rings: { x: number; z: number; age: number; life: number; wide: number }[] = []; private hoops: THREE.InstancedMesh; private wake = 0; private drift: { x: number; z: number; yaw: number; fish: Fish; to: number }[] = []; private driftHerd: Herd;
  constructor(terrain: Terrain, tide: Tide, low: boolean) {
    this.ground = terrain; this.tide = tide; const coarse = low ? 0.42 : 0.8; const kin = new LimbedHide('ichthyostega', 'grown', coarse), big = new FishHide('eusthenodon', low ? 0.55 : 1); this.kin = new Limbed(kin, 'ichthyostega'); this.kinHerd = new Herd(kin, 1, COAT.ichthyostega); this.hunter = new Fish(big, 'eusthenodon'); this.hunterHerd = new Herd(big, 1, FISH.eusthenodon); this.hunterHerd.room = 0.05;
    this.shoals = (['remigolepis', 'oervigia'] as const).map((kind) => { const hide = new FishHide(kind, low ? 0.26 : 0.4), n = 14; return { kind, herd: new Herd(hide, n, FISH[kind]), fish: Array.from({ length: n }, () => new Fish(hide, kind)) }; }); const holo = new FishHide('holoptychius', low ? 0.4 : 0.7); this.driftHerd = new Herd(holo, 2, FISH.holoptychius); for (let i = 0; i < 2; i++) { const f = new Fish(holo, 'holoptychius'); f.stance.length = 120 + i * 25; this.drift.push({ x: brink(0) + 520 + i * 90, z: -300 + i * 500, yaw: i * 3, fish: f, to: i ? 1 : -1 }); }
    const hoop = new THREE.MeshBasicMaterial({ color: 0xe8ddc4, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }); this.hoops = new THREE.InstancedMesh(new THREE.RingGeometry(0.955, 1, 48).rotateX(-Math.PI / 2), hoop, 40); this.hoops.frustumCulled = false; this.hoops.renderOrder = 2; this.hoops.count = 0; this.root.add(this.kinHerd.mesh, this.hunterHerd.mesh, this.driftHerd.mesh, this.hoops, ...this.shoals.map((s) => s.herd.mesh));
  }
  private silt_: { puff(x: number, y: number, z: number, size: number): void } | null = null;
  /** Mud thrown up under water. */ puff(x: number, y: number, z: number, size: number): void { if (this.tide.level - this.ground.height(x, z) > 2) this.silt_?.puff(x, y, z, size); }
  /** Where the mud goes. */ stir(s: { puff(x: number, y: number, z: number, size: number): void }): void { this.silt_ = s; }
  /** A ring that runs out over the water. */ ripple(x: number, z: number, wide: number, life = 1.4): void { if (this.tide.level - this.ground.height(x, z) < 1) return; if (this.rings.length > 38) this.rings.shift(); this.rings.push({ x, z, age: 0, life, wide }); }
  *all(): Generator<Local> { const F = this.flood; if (!F) return; for (const p of F.prey) if (p.gone <= 0) yield { id: p.kind, x: p.x, y: p.y, z: p.z, length: p.length }; const h = F.hunter; yield { id: 'eusthenodon', x: h.x, y: h.y, z: h.z, length: h.length }; for (const d of this.drift) yield { id: 'holoptychius', x: d.x, y: d.fish.y, z: d.z, length: d.fish.stance.length }; }
  gather(): void { this.rings.length = 0; } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  update(dt: number, me: THREE.Vector3): void {
    const F = this.flood; this.tide.set(F?.level ?? FULL * 0.6); if (F) {
      const k = F.kin, L = k.L, go = k.speed / L; this.kin.stance.length = L; this.kin.update(dt, { speed: go, land: k.ashore ? 1 : 0, turn: k.turn * 0.5, jaw: k.snap > 0.3 ? 1 : 0, prop: k.ashore && go < 0.02 ? 1 : 0, at: { x: k.x, y: k.y, z: k.z, yaw: k.yaw, beat: k.beat, back: k.back } }, (x, z) => this.ground.height(x, z)); this.kinHerd.show(0, this.kin.stance, k.ashore ? 1 : 0);
      const h = F.hunter, f = this.hunter, flap = h.mood === 'stuck' ? 0.55 + 0.45 * Math.sin(F.clock * 0.9) : h.thrash > 0 ? 1 : 0; f.stance.length = h.length; f.x = h.x; f.z = h.z; f.y = h.y; f.yaw = h.yaw - h.turn * dt; f.update(dt, { speed: Math.max(h.speed / h.length, flap * 0.9), turn: h.turn + flap * 2.4 * Math.sin(F.clock * 7), jaw: h.jaw }); f.x = h.x; f.z = h.z; f.stance.place.set(h.x, h.y, h.z); this.hunterHerd.show(0, f.stance, h.mood === 'stuck' || h.thrash > 0 ? 1 : 0);
      if ((this.wake -= dt) <= 0 && h.y > F.level - h.length * 0.17 && F.depth(h.x, h.z) > 4) { this.wake = h.mood === 'lunge' ? 0.05 : 0.4; this.ripple(h.x + Math.sin(h.yaw) * h.length * 0.3, h.z + Math.cos(h.yaw) * h.length * 0.3, h.mood === 'lunge' ? 90 : 60, 2); }
      for (const s of this.shoals) { let n = 0; for (const p of F.prey) { if (p.kind !== s.kind || p.gone > 0 || n >= s.herd.count || Math.hypot(p.x - me.x, p.z - me.z) > 1100) continue; const q = s.fish[n]; q.stance.length = p.length; q.x = p.x; q.z = p.z; q.y = p.y; q.yaw = p.yaw - p.turn * dt; q.update(dt, { speed: p.aground > 0 ? 1.3 : p.speed / p.length, turn: p.turn + (p.aground > 0 ? 9 * Math.sin(F.clock * 21 + n) : 0), jaw: p.aground > 0 ? 0.6 : 0 }); q.stance.place.set(p.x, p.y, p.z); if (p.aground > 0) { q.stance.aim.multiply(this.roll.setFromAxisAngle(this.z, 1.1 * Math.sin(F.clock * 5 + n * 2))); if (Math.random() < dt * 5) this.ripple(p.x, p.z, p.length * 1.6, 0.8); } else if (p.fear > 0 && Math.random() < dt * 6) this.ripple(p.x, p.z, p.length * 1.2, 0.9); s.herd.show(n++, q.stance, p.aground > 0 ? 1 : 0); } for (; n < s.herd.count; n++) s.herd.hide(n); }
    }
    // Two big Holoptychius go up and down the channel and mind their own business.
    this.drift.forEach((d, i) => { if (d.z > 1000) d.to = -1; if (d.z < -1000) d.to = 1; const want = Math.atan2(clamp(brink(d.z) + 560 + i * 100 - d.x, -120, 120), d.to * 160), turn = clamp(Math.atan2(Math.sin(want - d.yaw), Math.cos(want - d.yaw)) * 1.2, -0.7, 0.7), v = 62; d.yaw += turn * dt; d.x += Math.sin(d.yaw) * v * dt; d.z += Math.cos(d.yaw) * v * dt; const f = d.fish; f.yaw = d.yaw - turn * dt; f.x = d.x; f.z = d.z; f.y = damp(f.y, this.ground.height(d.x, d.z) + 55 + i * 30, 0.6, dt); f.update(dt, { speed: 0.5, turn }); f.stance.place.set(d.x, f.y, d.z); this.driftHerd.show(i, f.stance, 0); });
    const M = new THREE.Matrix4(), one = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion(); this.rings = this.rings.filter((r) => (r.age += dt) < r.life); this.rings.forEach((r, i) => this.hoops.setMatrixAt(i, M.compose(at.set(r.x, this.tide.level + 0.15, r.z), q, one.setScalar(r.wide * Math.sqrt(r.age / r.life) * (r.age / r.life > 0.85 ? (1 - r.age / r.life) / 0.15 : 1) + 0.01)))); this.hoops.count = this.rings.length; this.hoops.visible = this.rings.length > 0; this.hoops.instanceMatrix.needsUpdate = true;
  }
  private roll = new THREE.Quaternion(); private z = new THREE.Vector3(0, 0, 1);
}

export function buildGreenland(terrain: Terrain, silt: Silt, density: number, tex: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: PlainCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void } {
  const low = density < 1, group = new THREE.Group(), solids = new Solids(), surface = sheet({ span: 9000, ripple: 8, deep: [0.07, 0.054, 0.03], rough: 0.5, soft: true, clear: 420 }, tex), tide = new Tide(terrain, FULL, surface), company = new PlainCompany(terrain, tide, low), garden = new Garden(terrain), MUD: P3 = [0.24, 0.155, 0.1]; group.add(surface); company.stir(silt);
  const dry = (x: number, z: number, gap = 0) => HOLLOWS.every((o) => Math.hypot(o.x - x, o.z - z) > o.r * 1.02 + gap) && brink(z) - x > 60 && !(x > -240 && Math.abs(z - 20 - x * 0.05) < 230), fringe = (r: () => number): [number, number] => { const o = HOLLOWS[Math.floor(r() * HOLLOWS.length)], a = o.way + Math.PI + (r() - 0.5) * 3.4, d = o.r * (1.08 + r() * 0.45); return [o.x + Math.sin(a) * d, o.z + Math.cos(a) * d]; }, back = (r: () => number): [number, number] => [-820 - r() * 700, (r() - 0.5) * 2900];
  const bush = [1, 2, 3].map((s) => shaped(rhacophyton(new Kit(low ? 0.45 : 1), s, low ? 6 : 9))), soft = lookThrough(rooted(MUD, 0.5, 60)), firm = lookThrough(rooted(MUD, 0.25, 60));
  garden.add(bush, soft, low ? 60 : 150, [...beds(361, { clumps: 26, each: [2, 5], apart: 48, size: [45, 105], at: fringe, ok: (x, z) => dry(x, z) }), ...beds(362, { clumps: 62, each: [3, 7], apart: 95, size: [70, 150], at: back })], { far: 1.5, shadow: !low });
  garden.add([1, 2].map((s) => shaped(clubmoss(new Kit(low ? 0.45 : 1), s))), firm, low ? 40 : 110, [...beds(363, { clumps: 13, each: [3, 7], apart: 42, size: [60, 125], at: fringe, ok: (x, z) => dry(x, z, -18) }), ...beds(364, { clumps: 34, each: [3, 8], apart: 80, size: [90, 170], at: back })], { far: 1.5, shadow: !low });
  // Woods stand on the higher ground behind the flat and beyond the river.
  const wood: { x: number; z: number; size: number; yaw: number; tilt: number; sink: number }[] = [], r = rng(365); for (let i = 0; i < (low ? 110 : 220); i++) { const far = i % 2 === 0, z = (r() - 0.5) * 6400, x = far ? brink(z) + 1420 + r() * r() * 1500 : -1500 - r() * r() * 1700; wood.push({ x, z, size: 620 + r() * 620, yaw: r() * TAU, tilt: (r() - 0.5) * 0.06, sink: 8 }); } const boughs = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }); boughs.colorNode = vec4((attribute('tint', 'vec4') as any).xyz.mul((texture(mudTexture(256), positionWorld.xz.add((positionWorld as any).y).div(90)) as any).a.mul(0.9).add(0.55)), 1);
  [1, 2, 3].forEach((s) => { const g = shaped(tree(new Kit(low ? 0.6 : 1), s)), own = wood.filter((_, i) => i % 3 === s - 1), o = new THREE.InstancedMesh(g, boughs, own.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); own.forEach((w, i) => o.setMatrixAt(i, M.compose(new THREE.Vector3(w.x, plain(w.x, w.z) - w.sink, w.z), q.setFromEuler(e.set(w.tilt, w.yaw, 0)), new THREE.Vector3().setScalar(w.size)))); o.frustumCulled = false; group.add(o); });
  // Undergrowth at the foot of the woods, too far off for anybody to walk through.
  { const g = shaped(rhacophyton(new Kit(0.4), 7, 7)), n = low ? 150 : 320, o = new THREE.InstancedMesh(g, boughs, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) { const far = i % 3 > 0, z = (r() - 0.5) * 4600, x = far ? brink(z) + 1330 + r() * r() * 700 : -1480 - r() * 500, S = 130 + r() * 170; o.setMatrixAt(i, M.compose(new THREE.Vector3(x, plain(x, z) - 4, z), q.setFromEuler(e.set(0, r() * TAU, 0)), new THREE.Vector3(S * 1.3, S, S * 1.3))); } o.frustumCulled = false; group.add(o); }
  // Trunks that the flood has left on the flat.
  const trunks = [[-60, 210, 330, 0.7], [240, -230, 260, 2.2], [-420, -330, 420, 1.2], [-380, 120, 240, 2.8], [290, 420, 300, 0.25], [-760, 260, 460, 1.9], [180, -640, 380, 0.5]].map(([x, z, size, yaw]) => ({ x, z, size, yaw, tilt: 0, sink: size * 0.012 })), wood2 = rooted(MUD, 0, 70); garden.add([1, 2].map((s) => shaped(log(new Kit(low ? 0.7 : 1), s))), wood2, 8, trunks, { far: 3 }); LOGS.splice(0, 99, ...trunks);
  group.add(garden.group); const eye = new THREE.Vector3(); return { group, obstacles: [], solids, company, garden, update(e, me) { eye.copy(e); garden.update(e, me, Math.min(PLAIN, 520 + 90 * me.scale)); } };
}
/** Where the trunks lie. */ export const LOGS: { x: number; z: number; size: number; yaw: number }[] = [];
