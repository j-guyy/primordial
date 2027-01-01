import { bed } from '../core/thrift.ts';
import { Garden } from './garden.ts';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, attribute, cameraViewMatrix, cos, dFdx, dFdy, exp, float, floor, fract, fwidth, mix, mx_fractal_noise_float, normalWorldGeometry, positionWorld, sign, sin, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, lerp, noise2, rng, smooth, wrapAngle } from '../core/noise.ts';
import { swing } from '../core/motion.ts';
import { leptomitus } from '../creature/delta.ts';
import { choia, emptyShell, fallenShield, fezouataFlock, pirania, rhopalocystis, shedSkin } from '../creature/fezouata.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import { Clouds, NODES, type Cloud } from '../game/clouds.ts';
import type { Diet } from '../game/needs.ts';
import type { Body } from './apart.ts';
import { away, wanderer } from './bodies.ts';
import type { Local } from './community.ts';
import { Dust } from './dust.ts';
import { Dwellers, type Dweller, type Folk, type Species } from './dwellers.ts';
import type { Obstacle } from './flora.ts';
import { Lying, plain, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids, type Bulk } from './solid.ts';
import { broad, chart, relief, seats, type Zone } from './seabed.ts';
import { Storm } from './storm.ts';
import { hashTexture, maskTexture, mudTexture } from './textures.ts';
import type { Floor, Terrain } from './terrain.ts';
import { veil, type Climate } from './water.ts';
import { hollow } from './wet.ts';

/** Cold, clear-ish water about 70 m down under a polar summer sky. How clear it was and what colour it had are our guess. */
export const COLD: Climate = {
  below: [0.012, 0.045, 0.055], level: [0.03, 0.125, 0.15], above: [0.2, 0.52, 0.55], haze: 0.0072, absorb: [1.3, 0.95, 0.9], glow: 0.35, sun: 0xe6f4f0, sunlight: 3.3, sky: 0x8fc8d0, bounce: 0x4f5a50, skylight: 0.6, fill: 0.5,
  mirror: [[0.03, 0.05, 0.05], [0.07, 0.2, 0.22], [0.7, 1.1, 1.1]], exposure: 1.3, ripple: 0, shafts: 0.07, snow: [0.55, 0.68, 0.66], lamp: 0.95, veil: [0.075, 0.105, 0.13],
};
/** A plain of fine silt, burrowed all over, with hardly a slope anywhere. */
function height(x: number, z: number): number {
  const X = x + 40000, Z = z + 40000, pit = noise2(X / 3.1, Z / 3.1, 14); return broad(x, z) + relief(x, z) + (fbm(X / 120, Z / 120, 2, 13) - 0.5) * 5 + (fbm(X / 17, Z / 17, 2, 23) - 0.5) * 1.5 + (fbm(X / 3.4, Z / 3.4, 2, 33) - 0.5) * 0.34 - 0.24 * smooth(0.74, 0.92, pit);
}
const SPAN = 21000; let map: THREE.DataTexture | null = null;
/** The picture of what lies where, shared by both parts of the floor. */
function zones(): THREE.DataTexture { if (map) return map; const n = 512; map = new THREE.DataTexture(chart(n, SPAN), n, n, THREE.RGBAFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; return map; }
/** Reads a tiling picture so that its tiling never shows: every stretch of ground sees another part of it, and neighbours melt into each other. Slow: the light setting mixes two turned copies instead. */
function loose(t: THREE.Texture, at: any, pick: any): any { const k = pick.mul(9), i = floor(k), f = fract(k), dx = dFdx(at), dy = dFdy(at), part = (q: any) => (texture(t, at.add(vec2(sin(q.mul(3.17)), sin(q.mul(7.31))).mul(0.5))) as any).grad(dx, dy); return mix(part(i), part(i.add(1)), smoothstep(0.25, 0.75, f)); }
/**
 * The floor of the Fezouata: pale silt that burrowers have turned over, with black mud without oxygen just under it; storm sand in ripples from
 * a hand to a metre long; beds of broken shells; darker ground that animals have settled; channels scoured down to stiff mud; and the
 * furrows of big trilobites that ploughed through it (doi.org/10.1038/srep39728).
 */
function mud(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), light = size <= 512, grain = mudTexture(size), mask = maskTexture(size), hash = hashTexture(size), p = positionWorld.xz as any, pick = (texture(mask, p.div(1370).add(0.13)) as any).g, where = texture(zones(), p.div(SPAN).add(0.5)) as any;
  const mott = texture(mask, vec2(p.dot(vec2(0.8, 0.6)), p.dot(vec2(-0.6, 0.8))).div(167)) as any, a = mix(vec4(0.5), texture(grain, p.div(7.3)) as any, smoothstep(0.7, 0.2, fwidth(p.x).add(fwidth(p.y)))) as any, b = (light ? texture(grain, vec2(p.dot(vec2(0.77, 0.64)), p.dot(vec2(-0.64, 0.77))).div(37)) : mix(texture(grain, p.yx.div(31).add(0.37)) as any, texture(grain, vec2(p.dot(vec2(0.77, 0.64)), p.dot(vec2(-0.64, 0.77))).div(47.3)) as any, smoothstep(0.35, 0.65, mott.b))) as any, c = texture(grain, vec2(p.dot(vec2(0.88, 0.47)), p.dot(vec2(-0.47, 0.88))).div(190).add(0.2)) as any, big = light ? mix(texture(mask, p.div(410)) as any, texture(mask, vec2(p.dot(vec2(0.6, 0.8)), p.dot(vec2(-0.8, 0.6))).div(655).add(0.4)) as any, smoothstep(0.4, 0.6, pick)) : loose(mask, p.div(410), pick.mul(0.7).add(0.2)), mid = texture(mask, p.yx.div(58).add(0.31)) as any;
  // The edges of every zone are ragged, finer than the chart can say.
  const edge = mott.g.sub(0.5).mul(0.55).add(big.r.sub(0.5).mul(0.35)).add(mid.g.sub(0.5).mul(0.12)), ragged = (v: any) => smoothstep(0.3, 0.7, v.add(edge.mul(v.mul(float(1).sub(v)).mul(4)))), dug = smoothstep(0.1, 0.8, attribute('dug', 'float')) as any, sand = ragged(where.r), bed = ragged(where.g), meadow = ragged(where.b), low = smoothstep(0.15, 0.8, where.a) as any;
  const tone = a.a.mul(0.4).add(b.a.mul(0.35)).add(big.g.mul(0.35)), silt = mix(vec3(0.07, 0.072, 0.058), vec3(0.33, 0.305, 0.225), smoothstep(0.32, 0.86, tone)) as any, film = smoothstep(0.46, 0.72, mott.r.mul(0.7).add(mid.r.mul(0.3)).add(b.a.sub(0.5).mul(0.35))) as any;
  // Ripples run across the way the storm waves came. Each length fades out before it would shimmer.
  const run = p.dot(vec2(0.83, 0.55)), wind = big.g.mul(7).add(pick.mul(26)), wave = (long: number, bend: number) => { const q = run.mul(6.2832 / long).add(wind.mul(bend)), seen = smoothstep(2.2, 0.7, fwidth(q)) as any, crest = float(1).sub(abs(sin(q.mul(0.5))).mul(2)); return { crest: crest.mul(seen), slope: cos(q.mul(0.5)).mul(sign(sin(q.mul(0.5)))).mul(seen) }; };
  const small = wave(13, 1), wide = wave(105, 0.55), ripple = sand.mul(float(1).sub(dug)), ups = small.crest.mul(0.45).add(wide.crest.mul(0.75)).mul(ripple);
  // Furrows: winding bands, broken off wherever the noise says that nobody passed.
  const furrow = (u: any, v: any, seed: number) => { const line = v.add(sin(u.div(173).add(seed)).mul(74)).add(sin(u.div(61).add(seed * 2.7)).mul(17)), k = fract(line.div(640)).sub(0.5).mul(640), there = smoothstep(0.5, 0.58, (texture(mask, vec2(u.div(1900), floor(line.div(640)).mul(0.137).add(seed * 0.31))) as any).g).mul(smoothstep(24, 7, fwidth(k))), pit = exp(k.div(7).pow2().negate()), rim = exp(abs(k).sub(11).div(3.6).pow2().negate()); return { deep: pit.sub(rim.mul(0.45)).mul(there), slope: k.div(12).mul(pit).sub(sign(k).mul(abs(k).sub(11)).div(9).mul(rim).mul(-0.5)).mul(there) }; };
  const f1 = furrow(p.x.mul(0.94).add(p.y.mul(0.34)), p.y.mul(0.94).sub(p.x.mul(0.34)), 1.3), f2 = furrow(p.y.mul(0.8).sub(p.x.mul(0.6)), p.x.mul(0.8).add(p.y.mul(0.6)), 4.1), soft = float(1).sub(low), trail = f1.deep.add(f2.deep).mul(soft);
  // Broken shells, thickest in the middle of a bed.
  const one = texture(hash, p.div(23)) as any, two = texture(hash, vec2(p.dot(vec2(0.8, 0.6)), p.dot(vec2(-0.6, 0.8))).div(14.7).add(0.43)) as any, pile = one.a.max(two.a.mul(0.9)), shell = smoothstep(0.98, 1.05, pile.mul(0.75).add(bed.mul(0.5).add(bed.mul(mott.r.mul(0.75).add(mid.g.mul(0.25))).mul(0.42))).add(a.a.sub(0.5).mul(0.2))).mul(smoothstep(0.1, 0.2, pile)).mul(float(1).sub(dug)) as any;
  let ground = mix(silt, silt.mul(vec3(0.42, 0.5, 0.33)), film.mul(0.72)) as any; ground = mix(ground, mix(vec3(0.27, 0.245, 0.17), vec3(0.47, 0.43, 0.31), tone), sand.mul(0.85)); ground = mix(ground, ground.mul(vec3(0.58, 0.56, 0.36)), meadow.mul(0.75)); ground = mix(ground, mix(vec3(0.05, 0.055, 0.055), vec3(0.13, 0.135, 0.12), tone), low.mul(0.9));
  ground = ground.mul(hollow(a.b)).mul(hollow(b.b, 0.7)).mul(ups.mul(0.28).add(1)).mul(float(1).sub(trail.max(0).mul(0.5))).add(vec3(0.07, 0.066, 0.05).mul(trail.negate().max(0)));
  const bone = mix(vec3(0.44, 0.39, 0.29), vec3(0.2, 0.17, 0.13), smoothstep(0.35, 0.7, mid.r)).mul(mix(float(0.5), float(1.2), smoothstep(0.2, 0.85, pile))); ground = mix(ground, bone, shell);
  m.colorNode = vec4(mix(ground, mix(vec3(0.02, 0.021, 0.022), vec3(0.055, 0.055, 0.052), a.a), dug), 1); m.roughnessNode = mix(mix(float(0.95), float(0.66), shell), float(0.72), dug); m.metalness = 0;
  const rough = a.xy.sub(0.5).mul(1.2).add(b.xy.sub(0.5).yx.mul(0.9)).add(c.xy.sub(0.5).mul(0.7)), flat = mix(rough, one.xy.sub(0.5).mul(1.7), shell).mul(float(1).sub(sand.mul(0.35))), waves = vec2(0.83, 0.55).mul(small.slope.mul(0.34).add(wide.slope.mul(0.3)).mul(ripple)), cut = vec2(-0.34, 0.94).mul(f1.slope).add(vec2(0.8, 0.6).mul(f2.slope)).mul(soft).mul(0.9), bump = flat.add(waves).add(cut);
  m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const SILT_FLOOR: Floor = { size: 260, cells: 520, deep: 0.9, heap: 0.5, height, material: mud, span: SPAN, coarse: 60 };

const FOLK: Species[] = [
  { id: 'ampyx', style: 'file', length: [1.6, 2.2], count: 27, high: [0, 0], pace: 2.4, kick: 0, beat: 4, side: 0, groups: 3, lift: 0.02 },
  { id: 'asaphellus', style: 'walk', length: [4, 6.5], count: 7, high: [0, 0], pace: 3, kick: 0, beat: 4, side: 0, lift: 0.045 },
  { id: 'anacheirurus', style: 'walk', length: [3, 5], count: 6, high: [0, 0], pace: 3.4, kick: 0, beat: 3, side: 0, lift: 0.045, hunts: 1.7 },
  { id: 'megistaspis', style: 'walk', length: [21, 28], count: 2, high: [0, 0], pace: 3.6, kick: 0, beat: 6, side: 0, lift: 0.035 },
  { id: 'marrellid', style: 'zip', length: [1.2, 2.4], count: 11, high: [0.8, 7], pace: 3, kick: 12, beat: 1.4, side: 0 },
  { id: 'setapedites', style: 'hop', length: [0.4, 0.7], count: 44, high: [0.1, 0.5], pace: 0.8, kick: 3, beat: 1.8, side: 0 },
  { id: 'cephalopod', style: 'zip', length: [3, 5], count: 10, high: [10, 70], pace: 4, kick: 17, beat: 2.2, side: 0, hunts: 3, strays: 1.3 },
  { id: 'drepanoistodus', style: 'zip', length: [2.6, 4], count: 9, high: [2.5, 26], pace: 9, kick: 13, beat: 1.7, side: 0, hunts: 3.2, strays: 1.2 },
  { id: 'babinka', style: 'stand', length: [0.7, 1.5], count: 30, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, lift: 0.08 },
  { id: 'selkirkia', style: 'lie', length: [2, 4], count: 13, high: [0, 0], pace: 0, kick: 0, beat: 5, side: 0 },
  { id: 'rhopalocystis', style: 'stand', length: [2, 3.6], count: 16, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, lift: 0.4 },
  { id: 'choia', style: 'stand', length: [2.4, 5], count: 9, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, lift: 0.02 },
  { id: 'pirania', style: 'stand', length: [2, 3.6], count: 9, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, lift: 0.4 },
  { id: 'villebrunaster', style: 'stand', length: [2, 4], count: 8, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, lift: 0 },
  { id: 'calvapilosa', style: 'walk', length: [1.5, 7], count: 5, high: [0, 0], pace: 0.5, kick: 0, beat: 6, side: 0, lift: 0 },
  { id: 'plumulites', style: 'walk', length: [1.6, 3], count: 7, high: [0, 0], pace: 1.6, kick: 0, beat: 3, side: 0, lift: 0.02 },
];
/** How they live. The ploughing trilobite left furrows (doi.org/10.1038/srep39728); the rest, and every number, is our guess. */
const DIETS: Record<string, Diet> = {
  ampyx: { lasts: 80, fills: 14, range: 40, wakes: 130, rests: 14 }, asaphellus: { lasts: 90, fills: 20, range: 34, wakes: 110, rests: 18 }, anacheirurus: { lasts: 110, fills: 14, range: 30, hunts: ['plumulites', 'setapedites'], sight: 18, chase: 8, wakes: 110, rests: 16 }, megistaspis: { lasts: 70, fills: 26, range: 60, wakes: 150, rests: 16 },
  marrellid: { lasts: 60, fills: 14, range: 30, wakes: 120, rests: 12 }, setapedites: { lasts: 45, fills: 10, range: 12, wakes: 200, rests: 8 }, cephalopod: { lasts: 130, fills: 1, range: 0, hunts: ['setapedites', 'marrellid'], sight: 40, chase: 7, wakes: 130, rests: 14 }, drepanoistodus: { lasts: 110, fills: 1, range: 0, hunts: ['setapedites'], sight: 26, chase: 6, wakes: 220, rests: 10 }, calvapilosa: { lasts: 90, fills: 20, range: 14, wakes: 140, rests: 24 }, plumulites: { lasts: 80, fills: 14, range: 20, wakes: 110, rests: 16 },
};
const FEZOUATA: Folk = { species: FOLK, diets: DIETS, flock: fezouataFlock, dim: () => 0.5 };
const BULKS: Record<string, Bulk> = {
  ampyx: { front: 0.5, back: 0.5, wide: 0.32, tall: 0.1 }, asaphellus: { front: 0.5, back: 0.5, wide: 0.3, tall: 0.09 }, anacheirurus: { front: 0.5, back: 0.5, wide: 0.27, tall: 0.09 }, megistaspis: { front: 0.5, back: 0.5, wide: 0.27, tall: 0.09 }, marrellid: { front: 0.4, back: 0.45, wide: 0.24, tall: 0.09 }, setapedites: { front: 0.5, back: 0.4, wide: 0.28, tall: 0.12 }, cephalopod: { front: 0.45, back: 0.5, wide: 0.08, tall: 0.08 },
  drepanoistodus: { front: 0.5, back: 0.5, wide: 0.065, tall: 0.04 }, babinka: { front: 0.4, back: 0.4, wide: 0.2, tall: 0.3 }, rhopalocystis: { front: 0.14, back: 0.14, wide: 0.14, tall: 0.4 }, choia: { front: 0.24, back: 0.24, wide: 0.24, tall: 0.07 }, pirania: { front: 0.06, back: 0.06, wide: 0.06, tall: 0.42 }, calvapilosa: { front: 0.5, back: 0.5, wide: 0.2, tall: 0.12 }, plumulites: { front: 0.5, back: 0.5, wide: 0.17, tall: 0.08 },
};

const SEIZE = 0.28;
/** Everybody small here. Whatever drives them, a hunter, a storm or a player, they gather speed over a few beats, and one that is caught is drawn into the claws instead of being there at once. */
export class Crowd extends Dwellers {
  private paces = new Map<Dweller, number>(); private grips = new Map<Dweller, { x: number; y: number; z: number; yaw: number; at: number; since: number }>(); private now = 0; private lately = 0; /** Where each was, and who has just turned up somewhere else: whoever hunted it gives up, or it would run after one far away in the haze. */ private seen = new Map<Dweller, { x: number; z: number }>(); private moved = new Set<Dweller>();
  constructor(...how: ConstructorParameters<typeof Dwellers>) { super(...how); this.web.there = (t) => t.gone <= 0 && !this.moved.has(t); this.web.quarry = (kinds, p, reach) => this.ahead_(kinds, p as Dweller, reach); }
  /** A very large player sees farther than they reach, so they grow into view at the rim and shrink out of it. */ private born = new Map<Dweller, number>();
  protected override shown(t: Dweller, d: number, far: number): number { const at = this.seen.get(t); if (at && Math.hypot(t.x - at.x, t.z - at.z) > 6 + t.length) this.born.set(t, this.now); return Math.max(0.02, smooth(1.14, 1.02, d / far) * smooth(0, 1.4, this.now - (this.born.get(t) ?? -9))); }
  private low(t: Dweller): boolean { const s = this.folk.species[t.kind].style; return s === 'walk' || s === 'stand' || s === 'file'; }
  /** One that has just turned up on the floor looks for a spot where it stands in nobody. */
  private clear(t: Dweller, me: THREE.Vector3, far: number): void { if (!this.low(t)) return; for (let k = 0; k < 12; k++) { const o = this.list.find((o) => o !== t && o.gone <= 0 && this.low(o) && Math.hypot(o.x - t.x, o.z - t.z) < (o.length + t.length) * 0.5); if (!o) return; const a = Math.atan2(t.x - me.x, t.z - me.z) + 0.35, d = clamp(Math.hypot(t.x - me.x, t.z - me.z), far * 0.86, far * 1.08); t.x = me.x + Math.sin(a) * d; t.z = me.z + Math.cos(a) * d; if (!Number.isNaN(t.faced) && this.folk.species[t.kind].style !== 'stand') t.need.startle(); } }
  /** A hunter picks what lies in front of it, rather than turning round for something behind. */
  private ahead_(kinds: string[], p: Dweller, reach: number): Dweller | null { let best: Dweller | null = null, most = reach; for (const t of this.list) { if (t.gone > 0 || t.held || !kinds.includes(t.id)) continue; const x = t.x - p.x, z = t.z - p.z, l = Math.hypot(x, t.y - p.y, z); if (l > most) continue; const flat = Math.hypot(x, z), on = (x * Math.sin(p.yaw) + z * Math.cos(p.yaw)) / (flat || 1); /* and nothing right underneath, which it could not dive steeply enough for */ if (Math.abs(t.y - p.y) > flat * 0.55 + p.length * 0.6) continue; if (on < 0.1 && l > p.length) continue; const d = l * (1.5 - 0.5 * on); if (d < most) { most = d; best = t; } } return best; }
  /** One that has shot past its prey lets it go and swims on, instead of wheeling round and round after it. */ private close = new Map<Dweller, number>();
  private passes(t: Dweller): void { const q = t.need.doing === 'hunt' ? t.need.prey : null; if (!q) { this.close.delete(t); return; } const x = q.x - t.x, z = q.z - t.z, d = Math.hypot(x, z), least = Math.min(d, this.close.get(t) ?? 1e9), behind = x * Math.sin(t.yaw) + z * Math.cos(t.yaw) < 0; this.close.set(t, least); /* It brakes for the last stretch, or it could not come round to its mouthful. */ if (d < t.length * 5) t.speed = Math.min(t.speed, Math.max(t.length * 2 + d * 1.2, t.speed * 0.95));
    if (behind && (least < t.length * 1.6 || d > t.length * 5)) { t.need.lose(); t.goal = t.yaw + clamp(wrapAngle(t.goal - t.yaw), -0.5, 0.5); this.close.delete(t); } }
  override update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.lately = dt; this.now += dt; this.moved.clear(); for (const t of this.list) { const at = this.seen.get(t); if (at && Math.hypot(t.x - at.x, t.z - at.z) > 6 + t.length) this.moved.add(t); this.seen.set(t, { x: t.x, z: t.z }); const was = this.paces.get(t); if (was !== undefined && t.gone <= 0 && !t.held && t.speed > was) t.speed = Math.min(t.speed, was + (4 + 16 * t.length) * dt); }
    super.update(dt, me, dangers, near, far, edge); for (const t of this.list) { const at = this.seen.get(t); if (at && t.gone <= 0 && !t.held && Math.hypot(t.x - at.x, t.z - at.z) > 6 + t.length) this.clear(t, me, far); this.paces.set(t, t.speed); this.passes(t); const g = this.grips.get(t); if (g && this.now - g.at > this.lately * 2.5) this.grips.delete(t); }
  }
  override hold(t: Dweller, at: { x: number; y: number; z: number }, share: number, yaw: number): void {
    let g = this.grips.get(t); if (!g) this.grips.set(t, g = { x: t.x - at.x, y: t.y - at.y, z: t.z - at.z, yaw: wrapAngle(t.yaw - yaw), at: this.now, since: this.now }); g.at = this.now; const k = 1 - smooth(0, SEIZE, this.now - g.since);
    super.hold(t, { x: at.x + g.x * k, y: at.y + g.y * k, z: at.z + g.z * k }, share, yaw + g.yaw * k);
  }
}

const FOOD = [0.86, 0.8, 0.36], SILT = [0.36, 0.27, 0.19], TRAIL = 40, MOST = 19;
/** What takes food out of the water: where its net is, how far it reaches and how strongly it draws, 0 to 1. */
export interface Net { x: number; y: number; z: number; reach: number; pull: number; slow: number }
/** Paints the clouds of food and silt, speck by speck, and lets nets draw them in. */
class CloudPainter {
  readonly group = new THREE.Group(); private specks: Dust; private haze: Dust; private near = uniform(10); private far = uniform(30); private per: number; private seat: Float32Array; private wake: Float32Array; private took = new Map<string, Float32Array>(); private r = rng(4); /** Fades them all out and in, for when one sea of clouds gives way to another. */ fade = 1;
  constructor(low: boolean) {
    const per = this.per = low ? 44 : 84, r = this.r, gauss = () => Math.sqrt(-2 * Math.log(1 - r() * 0.999)) * Math.cos(r() * 6.283); this.specks = new Dust(MOST * (NODES * per + TRAIL), { near: this.near }); this.haze = new Dust(MOST * NODES, { near: this.far, soft: 0 }); this.group.add(this.haze.mesh, this.specks.mesh);
    this.seat = new Float32Array(NODES * per * 5); for (let i = 0; i < this.seat.length; i += 5) { const wide = r() < 0.78 ? 0.62 : 2.1; this.seat.set([r(), gauss() * wide, gauss() * wide, gauss() * wide, 0.5 + r() ** 3 * 1.3], i); } this.wake = Float32Array.from({ length: TRAIL * 4 }, () => r());
  }
  forget(): void { this.took.clear(); }
  update(dt: number, eye: { x: number; y: number; z: number }, sea: Clouds, t: number, nets: Net[], scale: number, reach: number): void {
    const { seat, wake, per, r } = this, S = sea.S, big = per < 60 ? 1.25 : 1; this.near.value = 6.5 * scale; this.far.value = 17 * scale;
    if (this.fade > 0.01) for (const c of sea.near(eye, t)) {
      if (Math.hypot(c.middle.x - eye.x, c.middle.z - eye.z) > reach + 260 * S) continue;
      const colour = c.silt ? SILT : FOOD, L = c.nodes, thin = lerp(0.35, 1, Math.min(1, c.rich)) * this.fade; let gone = this.took.get(c.key); if (!gone) this.took.set(c.key, gone = new Float32Array(NODES * per));
      const drawn = nets.filter((n) => n.pull > 0.1 && Math.hypot(c.middle.x - n.x, c.middle.z - n.z) < 230 * S + n.reach);
      for (let q = 0; q < NODES; q++) {
        const a = L[q], b = L[Math.min(NODES - 1, q + 1)], end = Math.min(1, 0.35 + Math.min(q, NODES - 1 - q) * 0.35), w = c.core * end, by = drawn.filter((n) => Math.hypot(a.x - n.x, a.y - n.y, a.z - n.z) < n.reach + 70 * S), count = c.rich < 0.9 ? per * 0.5 : per;
        for (let i = 0; i < count; i++) {
          const id = q * per + i, e = id * 5, u = seat[e]; let g = gone[id]; if (g >= 1) continue; let x = a.x + (b.x - a.x) * u + seat[e + 1] * w, y = a.y + (b.y - a.y) * u + seat[e + 2] * w * 0.8, z = a.z + (b.z - a.z) * u + seat[e + 3] * w;
          for (const n of by) { const dx = n.x - x, dy = n.y - y, dz = n.z - z; if (g > 0 || (dx * dx + dy * dy + dz * dz < n.reach * n.reach && r() < dt * (c.silt ? 2.2 : 3.2) * n.pull)) { g = gone[id] = Math.min(1, g + dt * 2.6 / n.slow); const f = g * g; x += dx * f; y += dy * f; z += dz * f; break; } }
          this.specks.add(x, y, z, 0.8 * S * seat[e + 4] * big, colour, (c.silt ? 0.62 : 0.85) * (1 - g * 0.5) * thin);
        }
        this.haze.add(a.x, a.y, a.z, c.core * 3.7 * end, colour, (c.silt ? 0.34 : 0.3) * (0.25 + 0.75 * c.left[q]) * thin * (c.rich < 0.9 ? 0.45 : 1));
      }
      if (c.key[0] === 'b') continue; // Stragglers stream out behind, thicker towards the cloud they came from.
      const f = sea.flow(c.layer), fl = Math.hypot(f.x, f.z); for (let i = 0; i < TRAIL; i++) { const e = i * 4, u = wake[e] ** 1.7, d = (60 + u * 420) * S; this.specks.add(c.middle.x - f.x / fl * d + (wake[e + 1] - 0.5) * (90 + 200 * u) * S, c.middle.y + (wake[e + 2] - 0.5) * (40 + 90 * u) * S, c.middle.z - f.z / fl * d + (wake[e + 3] - 0.5) * (90 + 200 * u) * S, 0.8 * S, colour, 0.75 * (1 - u * 0.6) * thin); }
    }
    this.specks.send(); this.haze.send();
  }
}

export interface Drifter extends Local { yaw: number; pitch: number; speed: number; phase: number; net: number; seat: number; ride: string; way: number; skip: number; crowd: boolean; roll: number; /** How fast it swings round and how fast it rises. */ turn: number; rise: number }
/** Everything that lives off the clouds: big filter feeders that follow them and use them up, and floating colonies that hang where they are thickest. */
export class Drift {
  readonly root = new THREE.Group(); readonly list: Drifter[] = []; private flocks: Record<string, Flock> = {}; private kinds: Record<string, Drifter[]> = {}; private rand = rng(61); /** Where a great bloom draws the giants together. */ bloom: { x: number; z: number } | null = null; /** How far away they may be before they turn up somewhere else. */ reach = 900;
  constructor(detail: number) {
    const add = (id: string, count: number, length: () => number, crowd = 0) => { this.kinds[id] = Array.from({ length: count }, (_, i) => ({ id, x: 0, y: -900, z: 0, length: length(), yaw: 0, pitch: 0, speed: 0, phase: this.rand() * 9, net: 0, seat: 0, ride: '', way: 1, skip: i, crowd: i >= count - crowd, roll: 0, turn: 0, rise: 0 })); this.list.push(...this.kinds[id]); this.flocks[id] = fezouataFlock(id, count, detail); this.root.add(this.flocks[id].mesh); };
    add('aegirocassis', 7, () => 170 + this.rand() * 50, 5); add('pseudoangustidontus', 2, () => 45 + this.rand() * 25); add('sagenograptus', 14, () => 5 + this.rand() * 7); for (const f of Object.values(this.flocks)) f.room = 0.35;
  }
  place(x: number, z: number): void { for (const d of this.list) { d.ride = ''; if (d.id !== 'sagenograptus') this.put(d, x, z, d.crowd ? 0.4 : 0.75); } }
  private put(d: Drifter, x: number, z: number, near: number): void { const a = this.rand() * 6.283, r = this.reach * lerp(near, 1, this.rand()); d.x = x + Math.cos(a) * r; d.z = z + Math.sin(a) * r; d.y = 160 + this.rand() * 260; d.yaw = a + Math.PI + (this.rand() - 0.5); d.ride = ''; d.speed = 21 * Math.sqrt(d.length / 20); d.turn = d.rise = 0; }
  *near(): Generator<Drifter> { for (const d of this.list) if (d.length && d.y > -500) yield d; }
  update(dt: number, me: { x: number; y: number; z: number }, sea: Clouds, t: number, floor: (x: number, z: number) => number, top: number, shown: boolean): void {
    // Colonies hang in the thick middles of the clouds that pay, so they show from afar where to go.
    const near = shown ? sea.near(me, t).filter((c) => !c.silt && c.rich > 0.9).sort((a, b) => Math.hypot(a.middle.x - me.x, a.middle.z - me.z) - Math.hypot(b.middle.x - me.x, b.middle.z - me.z)) : [];
    // Each stays with its cloud for as long as that is near, shrinks away when it is gone, and only then opens out in another.
    const taken = new Map<string, number>(); for (const d of this.kinds.sagenograptus) if (d.ride) taken.set(d.ride, (taken.get(d.ride) ?? 0) + 1);
    this.kinds.sagenograptus.forEach((d, i) => {
      let c = near.find((c) => c.key === d.ride); if (!c && d.net < 0.02) { c = near.find((c) => (taken.get(c.key) ?? 0) < 3); d.ride = c?.key ?? ''; if (c) { taken.set(c.key, (taken.get(c.key) ?? 0) + 1); d.net = 0.02; } }
      d.net = clamp(d.net + (c ? dt : -dt) / 1.5); if (c) { const n = c.nodes[(i * 5 + (c.seed % 7)) % NODES], a = i * 2.4 + t * 0.03, w = c.core * (0.4 + (i % 3) * 0.35); d.x = n.x + Math.cos(a) * w; d.y = n.y + Math.sin(i * 1.7 + t * 0.12) * w * 0.7; d.z = n.z + Math.sin(a) * w; }
      if (d.net < 0.02) { d.y = -900; this.flocks.sagenograptus.set(i, d, 0, 0, 0, 0, 0); return; } d.phase += dt * 1.6; this.flocks.sagenograptus.set(i, d, d.length * Math.sqrt(sea.S) * smooth(0, 1, d.net), i * 2.4 + t * 0.03, 0.1 * Math.sin(t * 0.3 + i), d.phase, 0.3, 0, 0, 0.12 * Math.sin(t * 0.23 + i * 2));
    });
    for (const id of ['aegirocassis', 'pseudoangustidontus']) this.kinds[id].forEach((d, i) => {
      const F = this.flocks[id]; if (!shown || (d.crowd && !this.bloom)) { d.y = -900; F.set(i, d, 0, 0, 0, 0, 0); return; } if (d.y < -500) this.put(d, me.x, me.z, d.crowd ? 0.4 : 0.8);
      if (!d.crowd && Math.hypot(d.x - me.x, d.z - me.z) > this.reach * 1.25) this.put(d, me.x, me.z, 0.85); let to = { x: d.x + Math.sin(d.yaw) * 400, y: 260, z: d.z + Math.cos(d.yaw) * 400 }; const quick = Math.sqrt(d.length / 20); let on = false;
      if (d.crowd && this.bloom) { const a = t * 0.05 + d.skip * 1.25, r = 230 + 70 * (d.skip % 3); to = { x: this.bloom.x + Math.cos(a) * r * 1.3, y: sea.level(d.skip % 3), z: this.bloom.z + Math.sin(a) * r * 1.3 }; if (Math.hypot(to.x - d.x, to.z - d.z) > this.reach * 2) this.put(d, this.bloom.x, this.bloom.z, 0.3); on = true; }
      else {
        const all = sea.near(d, t).filter((c) => !c.silt && c.rich > 0.5); let c: Cloud | undefined = all.find((c) => c.key === d.ride);
        if (!c) { c = all.sort((a, b) => Math.hypot(a.middle.x - d.x, a.middle.z - d.z) - Math.hypot(b.middle.x - d.x, b.middle.z - d.z))[Math.min(all.length - 1, d.skip % 3 + (this.rand() < 0.4 ? 1 : 0))]; if (c) { d.ride = c.key; const a = c.nodes[0], b = c.nodes[NODES - 1]; d.way = Math.hypot(a.x - d.x, a.z - d.z) < Math.hypot(b.x - d.x, b.z - d.z) ? 1 : -1; d.seat = d.way > 0 ? 0 : NODES - 1; } }
        if (c) { const n = c.nodes[clamp(d.seat, 0, NODES - 1)]; to = n; const s = Math.hypot(n.x - d.x, n.z - d.z); on = s < 170 * sea.S; if (s < d.length * 0.4 + 24) { c.left[clamp(d.seat, 0, NODES - 1)] *= 0.62; d.seat += d.way; if (d.seat < 0 || d.seat >= NODES) { d.ride = ''; d.skip = Math.floor(this.rand() * 4); } } }
      }
      // They go round the player rather than through them, and keep out of a storm's silt. So big a body starts to give way early, and swings slowly into every curve.
      const dx = d.x - me.x, dz = d.z - me.z, dist = Math.hypot(dx, dz) || 1, L = d.length, ahead = Math.hypot(to.x - d.x, to.z - d.z) || 1, wary = 1.6 * smooth(L * 1.6, L * 0.9, dist) * smooth(L * 0.7, L * 0.4, Math.abs(d.y - me.y)), way = Math.atan2((to.x - d.x) / ahead + (dx / dist) * wary, (to.z - d.z) / ahead + (dz / dist) * wary);
      d.turn = swing(d.turn, wrapAngle(way - d.yaw) * 0.6, 0.45, 0.4, dt); const turn = d.turn; d.yaw += turn * dt; d.roll = damp(d.roll, -turn * 0.7, 1.8, dt); d.net = damp(d.net, on ? 1 : 0, 1.4, dt); d.speed = damp(d.speed, lerp(34, 21, d.net) * quick, 0.8, dt);
      const low = Math.max(floor(d.x, d.z) + d.length * 0.3, top + d.length * 0.2), rise = d.rise = damp(d.rise, clamp((Math.max(to.y, low) - d.y) * 0.4, -9 * quick, 9 * quick), 1.2, dt); d.y += rise * dt; d.pitch = damp(d.pitch, clamp(Math.atan2(rise, d.speed), -0.35, 0.35), 1.2, dt); d.x += Math.sin(d.yaw) * d.speed * dt; d.z += Math.cos(d.yaw) * d.speed * dt; d.phase += dt * (1 + d.speed / (17 * quick) * 3) / Math.pow(d.length / 20, 0.36) * 2.4;
      F.set(i, d, d.length, d.yaw, d.pitch, d.phase, 0.62 + 0.2 * clamp(d.speed / (34 * quick)), d.net, clamp(turn * 0.45, -0.2, 0.2), d.roll);
    });
  }
  *outlines(): Generator<Body> { for (const d of this.near()) if (d.id !== 'sagenograptus') yield { at: d, x: d.x, y: d.y, z: d.z, yaw: d.yaw, pitch: d.pitch, front: d.length * 0.5, back: d.length * 0.5, wide: d.length * 0.13, tall: d.length * 0.09, turn: (by) => { d.yaw += by; } }; }
}

/** The top of the layer of silt that a storm stirs up. Whoever swims above it looks down on a rolling sheet. */
class Sheet {
  readonly mesh: THREE.Mesh; private cover = uniform(0); private size = uniform(1);
  constructor() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), p = (positionWorld.xz as any).div(this.size), roll = (mx_fractal_noise_float((vec3 as any)(p.x.div(17), p.y.div(17), time.mul(0.14)), 4) as any).mul(0.5).add(0.5), fine = (mx_fractal_noise_float((vec3 as any)(p.x.div(4.4), p.y.div(4.4), time.mul(0.35)), 3) as any).mul(0.5).add(0.5), away = uv().sub(0.5).length().mul(2);
    m.colorNode = vec4(mix(vec3(0.045, 0.042, 0.034), vec3(0.23, 0.2, 0.15), smoothstep(0.25, 0.85, roll.mul(0.6).add(fine.mul(0.4)))), 1); m.opacityNode = smoothstep(float(1).sub(this.cover.mul(1.25)), float(1.3).sub(this.cover.mul(1.25)), roll.mul(0.7).add(fine.mul(0.3))).mul(smoothstep(1, 0.5, away)).mul(0.92);
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 1;
  }
  update(eye: THREE.Vector3, scale: number, cover: number, top: number): void { this.mesh.visible = cover > 0.02; this.cover.value = cover; this.size.value = scale; this.mesh.position.set(eye.x, top, eye.z); this.mesh.scale.setScalar(150 * Math.max(1, scale) ** 0.75); }
}

/** What the animals here share: the clouds of food and who lives off them, the storms, and everybody on the mud. */
export class FezouataCompany implements Company {
  readonly root = new THREE.Group(); readonly storm = new Storm(); readonly small: Dwellers; readonly drift: Drift; readonly painter: CloudPainter; clouds = new Clouds(40, 5); /** Seconds that the clouds have drifted. */ time = 0; readonly nets: Net[] = []; /** The hunters of whoever is being played. */ near: Local[] = []; /** Whether storms may come up. */ running = false; /** How large the player sees the world. */ scale = 1; me = new THREE.Vector3();
  /** Patches of stirred-up silt that hide whatever is inside: where, how wide and for how long. */ readonly murk: { x: number; y: number; z: number; r: number; left: number }[] = [];
  /** How large an animal without eyes is, for how close to the camera these fade away. */ readonly lens = uniform(1); /** Food, smells and trails for an animal without eyes. */ readonly crumbs: Dust; /** Swarms and fast water. */ readonly glints: Dust; readonly mud: Dust; private wide = uniform(8); readonly marks: Dust; private clock = 0; private ground: Terrain; private next: Clouds | null = null; private plough = 0;
  constructor(terrain: Terrain, solids: Solids, low: boolean) {
    this.ground = terrain; this.small = new Crowd(terrain, solids, low ? 0.5 : 0.9, low ? 0.72 : 1, rng(478), FEZOUATA); this.drift = new Drift(low ? 0.6 : 1); this.painter = new CloudPainter(low);
    this.crumbs = new Dust(640, { near: this.lens.mul(2), soft: 0.2, fog: false }); this.glints = new Dust(low ? 520 : 900, { near: this.wide, soft: 0.05 }); this.mud = new Dust(low ? 90 : 150, { near: this.wide, soft: 0 }); this.marks = new Dust(90, { near: this.lens.mul(2), soft: 0.12, fog: false, tall: 0.45 }); this.root.add(this.small.root, this.drift.root); this.storm.wait = 150;
  }
  /** Above this a swimmer is clear of a storm's silt. */
  get top(): number { return broad(this.me.x, this.me.z) + 30 + 34 * Math.pow(this.scale, 0.8); }
  /** How deep in a storm's silt a height is, 0 to 1. */
  buried(y: number): number { return clamp(this.storm.murk * 2.4) * smooth(this.top, this.top - 5 * this.scale - 4, y); }
  /** The clouds for an animal of this length. The old ones fade away and the new ones begin where it is. */
  cast(length: number, at: { x: number; z: number }, thin: boolean, now = false): void { const n = new Clouds(length, Math.floor(Math.random() * 900) + 1); n.thin = thin; n.ox = at.x - n.cell * 0.5; n.oz = at.z - n.cell * 0.5; const f = n.flow(1); n.ox -= f.x * this.time; n.oz -= f.z * this.time; if (now) { this.clouds = n; this.next = null; this.painter.fade = 1; this.painter.forget(); } else this.next = n; }
  /** Whether the clouds are just being changed. */ get changing(): boolean { return !!this.next; }
  *all(): Generator<Local> { yield* this.near; yield* this.small.locals(); yield* this.drift.near(); }
  gather(x: number, z: number, near: number, far: number, edge: number): void { this.me.set(x, 0, z); this.small.gather(x, z, near, Math.min(far, 420), edge); this.drift.place(x, z); this.murk.length = 0; }
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    this.clock += dt; this.time += dt; this.me.copy(me); const S = this.storm; S.update(dt, this.running || S.phase !== 'calm'); for (const m of this.murk) m.left -= dt; while (this.murk[0]?.left <= 0) this.murk.shift();
    const P = this.painter; if (this.next) { P.fade = Math.max(0, P.fade - dt / 1.2); if (P.fade <= 0) { this.clouds = this.next; this.next = null; P.forget(); } } else P.fade = Math.min(1, P.fade + dt / 1.6);
    this.small.update(dt, me, dangers, near, Math.min(far, 420), edge); const shown = veil.on.value < 0.6; this.drift.reach = 420 * Math.pow(Math.max(1, this.scale), 0.65); this.drift.update(dt, me, this.clouds, this.time, (x, z) => this.ground.height(x, z), S.murk > 0.15 ? this.top : -1e3, shown);
    // The ploughing trilobite shoves its head through the mud, and turns up food behind it.
    if ((this.plough -= dt) < 0) { this.plough = 0.25; for (const t of this.small.list) if (t.id === 'megistaspis' && t.gone <= 0 && t.speed > 1 && t.need.doing === 'feed' && Math.hypot(t.x - me.x, t.z - me.z) < 120) { const h = t.length * 0.4; this.ground.dig(t.x + Math.sin(t.yaw) * h, t.z + Math.cos(t.yaw) * h, t.length * 0.24, 0.35, 0.7); if (Math.random() < 0.05) this.small.pasture.drop(t.x - Math.sin(t.yaw) * t.length, t.z - Math.cos(t.yaw) * t.length, 5); } }
  }
  /** Inside a patch of silt that somebody stirred up, 0 to 1. */
  /** Draws the stirred-up silt: it billows out, hangs, and thins away. */
  billow(scale: number): void { this.wide.value = 7 * scale; const n = this.mud.count > 100 ? 26 : 16; for (const m of this.murk) { const k = this.clock, fade = clamp(m.left / 3); for (let i = 0; i < n; i++) { const a = i * 2.4 + m.x, u = Math.sqrt((i + 0.5) / n), h = ((i * 7) % n) / n; this.mud.add(m.x + Math.cos(a + k * 0.05) * u * m.r, m.y + (h - 0.35) * m.r * 0.9 + Math.sin(k * 0.4 + i) * m.r * 0.05, m.z + Math.sin(a + k * 0.05) * u * m.r, m.r * (0.75 + 0.35 * Math.sin(i * 1.7)) * (1.5 - 0.4 * fade), SILT, 0.55 * fade * (1 - 0.35 * u)); } } }
  clouded(p: { x: number; y: number; z: number }): number { let v = 0; for (const m of this.murk) v = Math.max(v, clamp((m.r - Math.hypot(m.x - p.x, (m.y - p.y) * 1.3, m.z - p.z)) / (m.r * 0.35)) * clamp(m.left / 2)); return v; }
  stinging() { return null; }
  *outlines(): Generator<Body> {
    for (const t of this.small.list) { const s = this.small.folk.species[t.kind]; if (away(t) || !BULKS[t.id]) continue; yield wanderer(t, BULKS[t.id], { floor: s.style !== 'zip' && s.style !== 'hop', rooted: s.style === 'stand', flat: t.id === 'babinka' || t.id === 'choia' || t.id === 'calvapilosa' }); } yield* this.drift.outlines();
  }
}

/** A patch of many small things as one shape, in cm, so that a whole meadow is cheap to draw. */
function patch(parts: THREE.BufferGeometry[], count: number, wide: number, size: [number, number], seed: number, up = 0): THREE.BufferGeometry {
  const r = rng(seed); return mergeGeometries(Array.from({ length: count }, (_, i) => { const a = r() * 6.283, d = Math.sqrt(r()) * wide, s = size[0] + (size[1] - size[0]) * r(), g = parts[i % parts.length].clone().rotateX((r() - 0.5) * 0.3).rotateY(r() * 6.283).scale(s, s, s).translate(Math.cos(a) * d, s * up - 0.1, Math.sin(a) * d); return g; }))!;
}
/** The same things for far away, where one is a few pixels tall: a stalk with its arms, a tube with its dark mouth, a spiny tube, a disc on its needles, a cone and a valve. */
function crude(kind: 'stalk' | 'tube' | 'spiny' | 'disc' | 'cone' | 'lid', bend = 0): THREE.BufferGeometry {
  const k = new Kit(0.3), T = Math.PI * 2, turned = (nu: number, nv: number, r: (u: number) => number, y: (u: number) => number, c: (u: number) => [number, number, number]) => k.surface(nu, nv, (u, v) => [Math.sin(v * T) * r(u) + bend * y(u) ** 2, y(u), Math.cos(v * T) * r(u)], { color: c });
  const blades = (n: number, from: number, y0: number, out: number, up: number, wide: number, c: [number, number, number]) => { for (let i = 0; i < n; i++) { const a = (i / n) * T, s = Math.sin(a), q = Math.cos(a); k.surface(1, 1, (u, v) => { const w = (v - 0.5) * wide * (1 - u * 0.5), r = from + out * u; return [s * r + q * w, y0 + up * u, q * r - s * w]; }, { color: c }); } };
  if (kind === 'stalk') { turned(5, 6, (u) => 0.045 + 0.105 * smooth(0.2, 0.75, u) - 0.08 * smooth(0.85, 1, u), (u) => -0.42 + u * 0.56, (u) => [0.5 + 0.1 * u, 0.35 + 0.08 * u, 0.2 + 0.04 * u]); blades(8, 0.07, 0.12, 0.13, 0.36, 0.034, [0.83, 0.66, 0.41]); }
  if (kind === 'tube') { turned(4, 7, (u) => 0.022 + 0.045 * Math.sin(Math.min(1, 0.06 + u) * 1.75) ** 0.8, (u) => u - 0.03, (u) => [0.36 + 0.3 * u, 0.31 + 0.27 * u, 0.19 + 0.2 * u]); turned(1, 7, (u) => 0.063 * (1 - u), (u) => 0.965 - 0.03 * u, () => [0.12, 0.1, 0.07]); }
  if (kind === 'spiny') { turned(3, 5, (u) => 0.03 + 0.022 * Math.sin(Math.min(1, u * 1.05 + 0.05) * 2.6), (u) => -0.42 + u * 0.84, () => [0.6, 0.45, 0.3]); for (const y of [-0.25, -0.05, 0.15, 0.32]) blades(5, 0.03, y, 0.1, 0.1, 0.02, [0.88, 0.8, 0.58]); }
  if (kind === 'disc') { turned(2, 12, (u) => 0.24 * u, (u) => 0.13 - 0.1 * u ** 2, (u) => [0.5 + 0.2 * u, 0.44 + 0.2 * u, 0.29 + 0.16 * u]); blades(16, 0.2, 0.055, 0.24, -0.04, 0.022, [0.88, 0.83, 0.65]); }
  if (kind === 'cone') k.surface(4, 6, (u, v) => { const r = lerp(0.1, 0.006, u); return [Math.sin(v * T) * r, Math.cos(v * T) * r, 0.5 - u]; }, { color: (u) => [0.6 - 0.22 * u, 0.5 - 0.2 * u, 0.37 - 0.15 * u] });
  if (kind === 'lid') k.surface(2, 8, (u, v) => [Math.sin(v * T) * 0.52 * u, 0.15 * Math.sqrt(1 - u * u), Math.cos(v * T) * 0.45 * u], { color: (u) => [0.2 + 0.1 * u, 0.18 + 0.09 * u, 0.13 + 0.07 * u] });
  return plain(k);
}
/** What lies and stands all over the wide floor. Only what is near the eye is drawn, and it grows out of the haze as it comes closer. */
class Strewn {
  readonly group = new THREE.Group(); private last = { x: 1e9, z: 0, reach: 0 }; private terrain: Terrain; private how: Parameters<typeof seats>[2] & { sink: number }; private near: THREE.InstancedMesh; private far: THREE.InstancedMesh | null; private close: number;
  /** `far` is a plain shape for whatever lies beyond `close` cm. It throws no shadow, as none would reach that far. */
  constructor(terrain: Terrain, shape: THREE.BufferGeometry, skin: THREE.Material, most: number, how: Parameters<typeof seats>[2] & { sink: number }, far?: THREE.BufferGeometry, close = 1e9) {
    this.terrain = terrain; this.how = how; this.close = close; const make = (g: THREE.BufferGeometry, n: number, shade: boolean) => { const m = new THREE.InstancedMesh(g, skin, n); m.receiveShadow = true; m.castShadow = shade; m.frustumCulled = false; m.count = 0; this.group.add(m); return m; };
    this.near = make(shape, far ? Math.ceil((Math.PI * (close * 1.1) ** 2) / how.cell ** 2) * how.each : most, true); this.far = far ? make(far, most, false) : null;
  }
  update(eye: { x: number; z: number }, reach: number): void {
    const L = this.last, step = Math.min(reach * 0.035, this.close * 0.12); if (Math.hypot(eye.x - L.x, eye.z - L.z) < step && Math.abs(reach - L.reach) < reach * 0.1) return; Object.assign(L, { x: eye.x, z: eye.z, reach }); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s3 = new THREE.Vector3(), H = this.terrain, { near, far, close } = this; near.count = 0; if (far) far.count = 0;
    for (const s of seats(eye, reach, this.how)) {
      const away = Math.hypot(s.x - eye.x, s.z - eye.z), to = far && away > close ? far : near; if (to.count >= to.instanceMatrix.count) continue;
      const d = 6, sx = (H.height(s.x + d, s.z) - H.height(s.x - d, s.z)) / (2 * d), sz = (H.height(s.x, s.z + d) - H.height(s.x, s.z - d)) / (2 * d), grow = s.size * smooth(1, 0.8, away / reach); q.setFromEuler(e.set(Math.atan(sz) + s.tilt, 0, -Math.atan(sx) + s.tilt * 0.5)); q.multiply(new THREE.Quaternion().setFromAxisAngle(at.set(0, 1, 0), s.yaw)); m.compose(at.set(s.x, H.height(s.x, s.z) - this.how.sink * grow, s.z), q, s3.setScalar(grow)); to.setMatrixAt(to.count++, m);
    }
    near.instanceMatrix.needsUpdate = true; if (far) far.instanceMatrix.needsUpdate = true;
  }
}

export function buildFezouata(terrain: Terrain, density: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: FezouataCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; warm: number; fall: number } } {
  const group = new THREE.Group(), rand = rng(479), solids = new Solids(), obstacles: Obstacle[] = [], low = density < 1, many = (n: number) => Math.round(n * (low ? 0.6 : 1));
  const strew = (count: number, size: () => number, tilt: number, sink: number, bunch = 0): Spot[] => { const list: Spot[] = []; let cx = 0, cz = 0; for (let i = 0; i < count; i++) { if (!bunch || i % bunch === 0) { const a = rand() * 6.283, r = Math.sqrt(rand()) * (rand() < 0.7 ? 620 : 2600); cx = Math.cos(a) * r; cz = Math.sin(a) * r; } const s = size(), q = bunch ? 3 + rand() * 11 : 0, b = rand() * 6.283; list.push({ x: cx + Math.cos(b) * q, z: cz + Math.sin(b) * q, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * tilt, sink: s * sink }); } return list; };
  // A few sponges, in loose stands. There were no reefs and no seaweed forests here.
  const stems = strew(420, () => 3 + rand() * 6, 0.25, 0.02, 5); for (const s of stems) { const y = terrain.height(s.x, s.z), r = s.size * 0.06; obstacles.push({ x: s.x, z: s.z, r, wide: r, h: s.size, top: y + s.size, slim: true }); solids.add(s.x, s.z, [0.1, 0.35, 0.6, 0.85].flatMap((t) => [s.x, y + s.size * t, s.z, r])); }
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; const at3 = positionWorld as any, speck = texture(mudTexture(256), vec2(at3.x.add(at3.z), at3.y.add(at3.x.mul(0.3))).div(3.1)) as any, coat = tint.mul(speck.a.mul(0.7).add(0.68)).mul(hollow(speck.b, 0.9)); skin.colorNode = vec4(coat, 1); skin.emissiveNode = coat.mul(0.1); const things: Lying[] = [];
  [-0.05, 0.1].forEach((bend, i) => things.push(new Lying(terrain, plain(leptomitus(new Kit(low ? 0.55 : 0.85), bend)), skin, many(120), stems.filter((_, n) => n % 2 === i)))); const garden = new Garden(terrain); garden.note('fezouatatube', stems);
  // Empty shells of cephalopods, and the valves of lampshells.
  const valve = new Kit(0.7); valve.surface(9, 20, (u, v) => { const a = v * 6.2832, r = 0.02 + 0.98 * u; return [Math.sin(a) * 0.52 * r, 0.15 * Math.sqrt(Math.max(0, 1 - r ** 2.4)), Math.cos(a) * 0.45 * r]; }, { color: (u, v) => { const k = 0.62 + 0.38 * u - 0.3 * Math.pow(Math.abs(Math.cos(v * 6.2832 * 14)), 6) * u; return [0.42 * k, 0.37 * k, 0.28 * k]; } });
  const hole = new Kit(0.7); hole.surface(9, 16, (u, v) => { const a = v * 6.2832, r = 0.09 + 0.41 * u, h = 0.2 * Math.exp(-(((r - 0.2) / 0.1) ** 2)) - 0.16 * Math.exp(-((r / 0.13) ** 2)); return [Math.sin(a) * r, h, Math.cos(a) * r]; }, { color: (u) => { const k = smooth(0, 0.3, u); return [0.015 + 0.2 * k, 0.015 + 0.19 * k, 0.014 + 0.145 * k]; } });
  things.push(new Lying(terrain, plain(emptyShell(new Kit(low ? 0.6 : 0.9))), skin, 60, strew(260, () => 2 + rand() * 3, 0.3, -0.06), !low), new Lying(terrain, plain(valve), skin, many(420), strew(4200, () => 0.4 + rand() ** 2 * 0.9, 0.9, 0.02, 8), !low), new Lying(terrain, plain(hole), skin, many(420), strew(4200, () => 0.5 + rand() * 0.9, 0.1, 0, 7), false));
  // More of them stand round the middle, where the small ones live: thickets of tubes, and spiny sponges a few steps apart.
  const stand = (count: number, bunch: number, wide: number, size: () => number): Spot[] => { const list: Spot[] = []; for (let i = 0, x = 0, z = 0, turn = 0; i < count; i++) { if (i % bunch === 0) { const a = rand() * 6.283, r = 45 + Math.sqrt(rand()) * 640; x = Math.cos(a) * r; z = Math.sin(a) * r; turn = rand() * 6.283; } const b = turn + i * 2.4, q = wide * Math.sqrt((i % bunch) / bunch) * (0.7 + 0.6 * rand()), l = size(); list.push({ x: x + Math.cos(b) * q, z: z + Math.sin(b) * q, size: l, yaw: rand() * 6.283, tilt: (rand() - 0.5) * 0.3, sink: l * 0.02 }); } return list; };
  const thicket = stand(540, 9, 11, () => 4 + rand() ** 1.6 * 9), spikes = stand(200, 4, 14, () => 3 + rand() * 3); for (const s of [...thicket, ...spikes]) { const y = terrain.height(s.x, s.z), r = s.size * 0.06; obstacles.push({ x: s.x, z: s.z, r, wide: r, h: s.size, top: y + s.size, slim: true }); solids.add(s.x, s.z, [0.1, 0.35, 0.6, 0.85].flatMap((t) => [s.x, y + s.size * t, s.z, r])); }
  const tubesToo = [0.09, -0.07].map((bend, i) => new Lying(terrain, plain(leptomitus(new Kit(low ? 0.4 : 0.7), bend)), skin, many(130), thicket.filter((_, n) => n % 2 === i))), spiky = new Lying(terrain, plain(pirania(new Kit(low ? 0.4 : 0.7))).translate(0, 0.42, 0), skin, many(70), spikes); things.splice(2, 0, ...tubesToo, spiky); garden.note('fezouatatube', thicket); garden.note('pirania', spikes);
  // Out on the wide floor, where the giants swim, everything goes on without end: meadows, sponge gardens, drifts of shells, and what the largest animals left behind.
  const D = low ? 0.34 : 0.5, stalk = plain(rhopalocystis(new Kit(D))), tubes = [plain(leptomitus(new Kit(D), 0.08)), plain(leptomitus(new Kit(D), -0.05))], spiny = plain(pirania(new Kit(D))), disc = plain(choia(new Kit(D))), cone = plain(emptyShell(new Kit(D))), lid = plain(valve), wide: Strewn[] = [], K = low ? 0.5 : 1;
  const lay = (shape: THREE.BufferGeometry, most: number, sink: number, cell: number, each: number, size: [number, number], likes: (z: Zone) => number, inner?: number, tilt?: number, far?: THREE.BufferGeometry) => { const t = new Strewn(terrain, shape, skin, far ? most : Math.round(most * K), { cell, each, seed: wide.length * 31 + 7, size, likes, sink, inner, tilt }, far, low ? 150 : 260); wide.push(t); group.add(t.group); }, faint = { stalk: crude('stalk'), tubes: [crude('tube', 0.08), crude('tube', -0.05)], spiny: crude('spiny'), disc: crude('disc'), cone: crude('cone'), lid: crude('lid') };
  lay(patch([stalk], 17, 27, [3, 6], 1, 0.42), 520, 0, 54, 1, [0.8, 1.4], (z) => z.meadow * 0.95 + 0.012, undefined, undefined, patch([faint.stalk], 17, 27, [3, 6], 1, 0.42)); lay(patch([...tubes, tubes[0], spiny], 12, 24, [5, 13], 2), 340, 0, 70, 1, [0.8, 1.5], (z) => z.meadow * 0.7 + 0.03 * (1 - z.scour), undefined, undefined, patch([...faint.tubes, faint.tubes[0], faint.spiny], 12, 24, [5, 13], 2)); lay(patch([disc], 7, 30, [6, 9.5], 3, 0.02), 150, 0, 110, 1, [0.8, 1.2], (z) => (1 - z.sand) * (1 - z.scour) * (0.12 + 0.4 * z.meadow), undefined, undefined, patch([faint.disc], 7, 30, [6, 9.5], 3, 0.02));
  lay(patch([cone, cone, lid, lid, lid], 15, 34, [2.4, 6], 4, 0.07), 230, 0, 86, 1, [0.8, 1.4], (z) => z.shells * 0.85, undefined, undefined, patch([faint.cone, faint.cone, faint.lid, faint.lid, faint.lid], 15, 34, [2.4, 6], 4, 0.07)); lay(plain(fallenShield(new Kit(low ? 0.6 : 1))), 24, 0.07, 640, 1, [34, 78], (z) => 0.5 + 0.4 * z.scour, 760, 0.16); lay(plain(shedSkin(new Kit(low ? 0.5 : 0.8))), 40, 0.02, 400, 1, [19, 30], (z) => 0.42 - 0.3 * z.scour);
  for (const t of things) { group.add(t.mesh); bed(t.mesh); } for (const t of wide) for (const m of t.group.children) bed(m as THREE.InstancedMesh); const sheet = new Sheet(), company = new FezouataCompany(terrain, solids, low), S = company.storm; group.add(sheet.mesh, company.painter.group, company.crumbs.mesh, company.glints.mesh, company.marks.mesh, company.mud.mesh); let before = performance.now(), inside = 0, eyeY = 0;
  return { group, obstacles, solids, company, garden,
    update(eye, me) {
      const now = performance.now(), dt = Math.min(0.05, (now - before) / 1000); before = now; eyeY = eye.y; const big = me.scale, blind = veil.on.value; things.forEach((t, i) => t.update(eye, clamp((i < 5 ? 170 : 95) * Math.pow(Math.max(0.4, big), 0.6), 60, i < 5 ? 620 : 260)));
      wide.forEach((t, i) => t.update(eye, (i < 4 ? 330 : 620) * Math.pow(Math.max(0.6, big / 6), 0.42)));
      company.painter.group.visible = blind < 0.6 && !document.body.classList.contains('held'); if (blind < 0.6) company.painter.update(dt, me.position, company.clouds, company.time, company.nets, big, 420 * Math.pow(Math.max(1, big), 0.65)); company.crumbs.send(); company.glints.send(); company.marks.send(); if (blind < 0.6) company.billow(big); company.mud.send(); sheet.update(eye, big, S.murk * 2 * (1 - blind), company.top);
    },
    weather() { inside = company.buried(eyeY); const open = 1 - veil.on.value; return { murk: clamp(S.murk * 0.12 + inside * 0.44) * open, dark: S.dark * 0.8 * open, roar: S.roar, x: S.x * S.push * 9 * open, z: S.z * S.push * 9 * open, warm: inside * 0.35 * open, fall: 0 }; } };
}
