import { bed as inView } from '../core/thrift.ts';
import * as THREE from 'three/webgpu';
import { beds, Garden, needledisc, rooted, shaped, thornbag, threadweed } from './garden.ts';
import { attribute, cameraPosition, cameraViewMatrix, float, instancedBufferAttribute, mix, mod, mx_fractal_noise_float, normalWorldGeometry, positionWorld, sin, smoothstep, texture, time, uniform, uv, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, noise2, rng, smooth } from '../core/noise.ts';
import { deltaFlock, leptomitus } from '../creature/delta.ts';
import { Follow } from '../core/motion.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import type { Company } from '../game/chapter.ts';
import { Ambush, dimness, Flood, Swept } from '../game/delta.ts';
import type { Local } from './community.ts';
import { Dwellers } from './dwellers.ts';
import { chengjiang } from './bodies.ts';
import type { Obstacle } from './flora.ts';
import { lean, Lying, plain, threads, tuft, type Spot } from './orsten.ts';
import type { Danger } from './shoal.ts';
import { Solids } from './solid.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { hollow, settled } from './wet.ts';
import type { Floor, Terrain } from './terrain.ts';

/** Ripples that waves left in the mud near the river, and none farther out. */
export function ripples(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, near = 1 - smooth(-120, 120, x); if (near <= 0) return 0; const bend = (noise2(X / 46, Z / 46, 5) - 0.5) * 14 + (noise2(X / 13, Z / 13, 6) - 0.5) * 2.6, w = 0.5 + 0.5 * Math.sin((X * 0.94 + Z * 0.34 + bend) * 0.74);
  return near * (0.35 + 0.65 * smooth(0.32, 0.6, noise2(X / 88, Z / 88, 9))) * (Math.pow(w, 1.6) - 0.4) * 1.05;
}
function height(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, d = dimness(x); // The bottom falls away gently from the river.
  return -x * 0.035 + (fbm(X / 390, Z / 390, 2, 2) - 0.5) * 44 + (fbm(X / 70, Z / 70, 2, 12) - 0.5) * (7 + 5 * d) + (fbm(X / 11, Z / 11, 2, 22) - 0.5) * (1.3 - 0.5 * d) + ripples(x, z);
}
/** Yellow-brown, rippled mud near the river, and smooth, grey-green mud under a dark film far from it. */
function silt(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), mud = mudTexture(size), mask = maskTexture(size), p = positionWorld.xz, a = texture(mud, p.div(23)), b = texture(mud, p.yx.div(6.7).add(0.37)), c = texture(mud, p.div(97).add(0.2)), big = texture(mask, p.div(290)), mid = texture(mask, p.yx.div(83).add(0.31)), spot = texture(mask, p.div(29).add(0.13));
  const far = smoothstep(-130, 150, positionWorld.x.add(big.r.sub(0.5).mul(150))), dug = smoothstep(0.12, 0.9, attribute('dug', 'float')), crest = attribute('cover', 'float'), tone = a.a.mul(0.45).add(b.a.mul(0.3)).add(big.g.mul(0.4));
  const gold = mix(vec3(0.085, 0.06, 0.031), vec3(0.29, 0.21, 0.115), smoothstep(0.3, 0.9, tone)).mul(crest.mul(0.62).add(0.62)), algae = smoothstep(0.52, 0.76, mid.r.add(a.a.sub(0.5).mul(0.4))).mul(0.5), green = mix(gold, gold.mul(vec3(0.62, 0.82, 0.4)), algae);
  // Near the river a thin living film holds the mud in dark patches with ragged edges, and fresh, pale silt lies bare between them. How it lay is our guess.
  const ragged = a.a.sub(0.5).mul(0.34).add(b.a.sub(0.5).mul(0.16)), mat = smoothstep(0.475, 0.51, spot.g.mul(0.66).add(mid.g.mul(0.34)).add(ragged)), fresh = smoothstep(0.51, 0.55, spot.r.mul(0.7).add(mid.b.mul(0.3)).add(ragged)).mul(mat.oneMinus());
  const near = mix(mix(green, green.mul(vec3(1.28, 1.24, 1.2)), fresh), green.mul(vec3(0.36, 0.41, 0.3)), mat.mul(0.86));
  const grey = mix(vec3(0.05, 0.056, 0.046), vec3(0.185, 0.19, 0.15), smoothstep(0.3, 0.9, tone)), film = smoothstep(0.4, 0.66, mid.g.add(b.a.sub(0.5).mul(0.35))), deep = mix(grey, grey.mul(vec3(0.42, 0.4, 0.42)), film.mul(0.7)), under = mix(mix(vec3(0.06, 0.052, 0.04), vec3(0.13, 0.11, 0.08), a.a), vec3(0.03, 0.032, 0.034), far);
  m.colorNode = vec4(mix(mix(near, deep, far), under, dug).mul(hollow(a.b)).mul(hollow(b.b, 0.7)), 1); m.roughnessNode = mix(float(0.94), float(0.8), dug); m.metalness = 0;
  const bump = a.xy.sub(0.5).mul(0.95).add(b.xy.sub(0.5).yx.mul(0.85)).add(c.xy.sub(0.5).mul(0.6)).mul(dug.mul(0.6).add(0.85)); m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const DELTA_FLOOR: Floor = { size: 480, cells: 560, deep: 1.6, heap: 0.9, height, material: silt, cover: (x, z) => clamp(0.5 + ripples(x, z) * 0.9), span: 5400, coarse: 16 };

/** The lid of brown river water that slides out overhead before the mud comes down. */
class Lid {
  readonly mesh: THREE.Mesh; private cover = uniform(0); private size = uniform(1);
  constructor() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), p = (positionWorld.xz as any).div(this.size), roll = (mx_fractal_noise_float((vec3 as any)(p.x.div(19), p.y.div(19), time.mul(0.12)), 4) as any).mul(0.5).add(0.5), fine = (mx_fractal_noise_float((vec3 as any)(p.x.div(5), p.y.div(5), time.mul(0.3)), 3) as any).mul(0.5).add(0.5), away = uv().sub(0.5).length().mul(2);
    m.colorNode = vec4(mix(vec3(0.05, 0.028, 0.012), vec3(0.42, 0.25, 0.1), smoothstep(0.25, 0.85, roll.mul(0.65).add(fine.mul(0.35)))), 1); m.opacityNode = smoothstep(float(1.05).sub(this.cover.mul(1.3)), float(1.35).sub(this.cover.mul(1.3)), roll.mul(0.7).add(fine.mul(0.3))).mul(smoothstep(1, 0.35, away)).mul(0.93);
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(Math.PI / 2), m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = -1;
  }
  /** Returns the height at which it lies, always above the eye and well clear of the bottom. */
  update(eye: THREE.Vector3, me: THREE.Vector3, scale: number, cover: number, floor: number): number { const s = Math.max(0.8, scale); this.mesh.visible = cover > 0.01; this.cover.value = cover; this.size.value = s; this.mesh.position.set(eye.x, Math.max(floor + 28, me.y + 15 * s, eye.y + 9 * s), eye.z); this.mesh.scale.setScalar(150 * s); return this.mesh.position.y; }
}
/** Flakes of river mud that sink past the eye. */
class Rain {
  readonly sprite: THREE.Sprite; private eye = uniform(new THREE.Vector3()); private power = uniform(0); private scale = uniform(1); private drop = uniform(0);
  constructor(count: number) {
    const rand = rng(12), s = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(() => rand()), 4)) as any, span = this.scale.mul(44), sway = (vec3 as any)(sin(time.mul(0.9).add(s.w.mul(60))).mul(0.5), this.drop.mul(s.w.mul(0.7).add(0.6)).negate(), sin(time.mul(0.7).add(s.x.mul(60))).mul(0.5)).mul(this.scale), p = (mod as any)(s.xyz.mul(span).add(sway).sub(this.eye), span).sub(span.div(2)), m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), d = uv().sub(0.5).length();
    m.positionNode = p.add(this.eye); m.scaleNode = s.w.pow(3).mul(0.5).add(0.09).mul(this.scale); m.colorNode = vec4(mix(vec3(0.12, 0.075, 0.035), vec3(0.42, 0.29, 0.15), s.x), 1); m.opacityNode = smoothstep(0.5, 0.08, d).mul(this.power).mul(0.62).mul(smoothstep(1, 0.6, p.length().div(span.div(2)))).mul(smoothstep(2.5, 7, positionWorld.sub(cameraPosition).length().div(this.scale)));
    this.sprite = new THREE.Sprite(m as any); this.sprite.count = count; this.sprite.frustumCulled = false; this.sprite.renderOrder = 3; this.sprite.visible = false;
  }
  update(dt: number, eye: THREE.Vector3, scale: number, power: number): void { this.sprite.visible = power > 0.02; this.power.value = power; this.scale.value = Math.max(0.55, scale); this.eye.value.copy(eye); this.drop.value += dt * 3.4; }
}

type Puff = (x: number, y: number, z: number, strength: number, thick?: number) => void;
export interface Lurker extends Local { yaw: number; mind: Ambush; /** True for one frame when its mouth has just snapped shut. */ snapped: boolean; breath: number; heave: number; lean: number; mid: number; /** How far out of the mud it is drawn: it follows its mind with the weight of a very large body. */ out: Follow; /** How hard it holds on, 0 to 1, and the phases of its limbs and of its rocking. */ hold: number; phase: number; rock: number }
/** Omnidens, buried in the dim half. Nothing shows but a dent that puffs now and then, until it heaves itself out of the mud. That it lay in wait like this is our guess. */
export class Lurkers {
  readonly list: Lurker[] = []; readonly flock: Flock; private terrain: Terrain; private puff: Puff;
  constructor(terrain: Terrain, detail: number, puff: Puff, rand = rng(77)) {
    this.terrain = terrain; this.puff = puff; for (const [x, z] of [[265, -170], [330, 210], [470, -20], [410, -430], [560, 330], [210, 480], [820, -260], [980, 420], [1300, -700], [1500, 260], [395, 95], [505, -215], [400, 370], [640, 90]]) this.list.push({ id: 'omnidens', x: x + rand() * 30, z: z + rand() * 30, y: 0, length: 95 + rand() * 45, yaw: rand() * 6.28, mind: new Ambush(), snapped: false, breath: rand() * 3, heave: 0, lean: 0, mid: 0, out: new Follow(), hold: 0, phase: rand() * 6, rock: 0 }); this.flock = deltaFlock('omnidens', this.list.length, detail); this.flock.room = 0.1; // seen from close by: hiding it there made it blink in and out
  }
  /** Where the ring of teeth is once it is up. */
  mouth(o: Lurker): { x: number; y: number; z: number } { const h = o.length * 0.42; return { x: o.x + Math.sin(o.yaw) * h, y: this.terrain.height(o.x, o.z) + o.length * 0.075, z: o.z + Math.cos(o.yaw) * h }; }
  update(dt: number, clock: number, me: { x: number; z: number }): void {
    this.list.forEach((o, i) => {
      const m = o.mind, was = o.out.at, L = o.length, s = Math.sin(o.yaw), c = Math.cos(o.yaw), h = (a: number, b = 0) => this.terrain.height(o.x + (s * a + c * b) * L, o.z + (c * a - s * b) * L); o.snapped = m.update(dt); const up = clamp(o.out.to(m.up, 8, dt)); o.heave = damp(o.heave, Math.abs(up - was) / Math.max(dt, 1e-3), 5, dt); o.hold = damp(o.hold, m.grip ? 1 : 0, 4, dt); o.phase += dt * (1.3 + 4 * o.hold); o.rock += dt * (3.4 + 2.6 * o.hold);
      const close = Math.hypot(o.x - me.x, o.z - me.z) < 330, at = this.mouth(o);
      if (close) { o.mid = h(0); o.lean = Math.atan2(h(0.42) - h(-0.42), 0.84 * L); } // it lies along the slope
      if (close && (up > 0.02 || m.over)) {
        // Mud rolls off its back and boils up round the mouth while it moves.
        const n = (o.heave * 46 + (m.grip ? 5 : 0)) * dt; for (let k = 0; k < Math.floor(n + Math.random()); k++) { const a = 0.5 - Math.random() ** 1.6 * 0.75, b = (Math.random() - 0.5) * 0.27, X = o.x + (s * a + c * b) * L, Z = o.z + (c * a - s * b) * L; this.puff(X, this.terrain.height(X, Z) + L * (0.01 + 0.05 * up * Math.random()), Z, L * (0.07 + 0.07 * Math.random()), 2.4); }
        if (o.heave > 0.3 && up > was) this.terrain.dig(at.x, at.z, L * 0.17, dt * 2.2);
      } else if (close && (o.breath -= dt) < 0) { o.breath = 2 + Math.random() * 2.4; for (let k = 0; k < 2; k++) this.puff(at.x + (Math.random() - 0.5) * 5, h(0.42) + 0.3, at.z + (Math.random() - 0.5) * 5, 2.8, 1.5); if (this.terrain.depth(at.x, at.z) < 0.7) this.terrain.dig(at.x, at.z, L * 0.09, 0.5, 0.8); }
      const e = up * up * (3 - 2 * up), shake = o.heave * 0.05 + 0.09 * o.hold; o.y = o.mid - L * (0.23 - 0.175 * e) + Math.sin(o.rock * 1.2) * L * 0.012 * o.hold;
      this.flock.set(i, o, up > 0.004 ? L : 0, o.yaw + Math.sin(o.rock) * shake * 0.6, o.lean * (1 - 0.5 * e) + 0.17 * e + Math.sin(o.rock * 1.3) * shake * 0.25, o.phase, 0.16 + 0.5 * Math.min(1, o.heave + o.hold), m.gape, 0.12, Math.sin(o.rock * 0.8) * shake);
    });
  }
  /** Those that can be seen, for the database. */
  *shown(): Generator<Local> { for (const o of this.list) if (o.mind.up > 0.25) yield o; }
}

/** What the animals here share: the floods, the mud that has been swept, places to hide, and everybody else. */
export class DeltaCompany implements Company {
  readonly root = new THREE.Group(); readonly flood = new Flood(); readonly swept = new Swept(); readonly small: Dwellers; readonly lurkers: Lurkers; readonly cover: { x: number; z: number; r: number; top: number }[]; private sponges: Local[]; private clock = 0; /** The height of the brown water overhead. */ lid = Infinity; /** Below this everybody has to stay: the brown water, once it has spread. */ get top(): number { return this.flood.cover > 0.2 ? this.lid : Infinity; } /** The hunters of whoever is being played. */ near: Local[] = []; private close: Local[] = [];
  constructor(small: Dwellers, lurkers: Lurkers, cover: DeltaCompany['cover'], sponges: Local[]) { this.small = small; this.lurkers = lurkers; this.cover = cover; this.sponges = sponges; this.root.add(small.root, lurkers.flock.mesh); }
  *all(): Generator<Local> { yield* this.near; yield* this.small.locals(); yield* this.lurkers.shown(); yield* this.close; }
  gather(x: number, z: number, near: number, far: number, edge: number): void { this.small.gather(x, z, near, far, edge); }
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void { this.clock += dt; if (this.close.length === 0 || Math.floor(this.clock) !== Math.floor(this.clock - dt)) this.close = this.sponges.filter((s) => Math.hypot(s.x - me.x, s.z - me.z) < 90); this.small.top = this.top; this.small.update(dt, me, dangers, near, far, edge); this.lurkers.update(dt, this.clock, me); }
  stinging() { return null; } outlines() { return chengjiang(this.small, this.lurkers); }
  /** Down among stems, where a hunter loses sight of something small. */
  covered(p: { x: number; y: number; z: number }, floor: number): boolean { return this.cover.some((t) => Math.abs(t.x - p.x) < t.r && Math.abs(t.z - p.z) < t.r && Math.hypot(t.x - p.x, t.z - p.z) < t.r && p.y - floor < t.top); }
}

export function buildChengjiang(terrain: Terrain, density: number, _tex: number, puff: Puff = () => {}): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: DeltaCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; warm: number; fall: number } } {
  const group = new THREE.Group(), rand = rng(520), solids = new Solids(), obstacles: Obstacle[] = [], many = (n: number) => Math.round(n * (0.4 + 0.6 * density)), low = density < 1;
  /** Things strewn over one half. Most of them lie within reach of the small animals, and fewer in the wide sea of the giant. */
  const strew = (count: number, side: -1 | 1, size: () => number, tilt: number, sink: number, bunch = 0): Spot[] => { const list: Spot[] = []; let cx = 0, cz = 0; for (let i = 0; i < count * 4 && list.length < count; i++) { if (!bunch || i % bunch === 0) { const a = rand() * 6.283, r = Math.sqrt(rand()) * (rand() < 0.55 ? 820 : 2300); cx = Math.cos(a) * r; cz = Math.sin(a) * r; if (rand() > (side < 0 ? 1 - dimness(cx) : dimness(cx))) { if (bunch) i += bunch - 1; continue; } } const s = size(), q = bunch ? 5 + rand() * 13 : 0, b = rand() * 6.283, x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q; list.push({ x, z, size: s, yaw: rand() * 6.283, tilt: (rand() - 0.5) * tilt, sink: s * sink }); } return list; };
  // Sponges, only in the calm half, in loose stands.
  const stems = strew(1150, 1, () => 4 + rand() * 7, 0.22, 0.02, 7); for (const s of stems) { const y = terrain.height(s.x, s.z), r = s.size * 0.06; obstacles.push({ x: s.x, z: s.z, r, wide: r, h: s.size, top: y + s.size, slim: true }); solids.add(s.x, s.z, [0.1, 0.35, 0.6, 0.85].flatMap((t) => [s.x, y + s.size * t, s.z, r])); }
  const skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, side: THREE.DoubleSide }), tint = (attribute('tint', 'vec4') as any).xyz; skin.colorNode = vec4(settled(tint, [0.2, 0.17, 0.11], 0.6, 7), 1); skin.emissiveNode = tint.mul(0.03);
  const things: Lying[] = [-0.05, 0.05, 0.14].map((bend, i) => new Lying(terrain, plain(leptomitus(new Kit(low ? 0.6 : 0.9), bend)), skin, many(150), stems.filter((_, n) => n % 3 === i)));
  // Straight threads of Sinocylindra near the river, which bend in the floods.
  const weeds = strew(900, -1, () => 3 + rand() ** 2 * 4, 0.1, 0, 5); for (const i of [0, 1]) things.push(new Lying(terrain, tuft(31 + i, low ? 14 : 26), threads(), many(170), weeds.filter((_, n) => n % 2 === i), !low));
  // Worm holes, two to a burrow, each with a little rim of thrown-up mud; and empty shells.
  const hole = new Kit(0.8); hole.surface(9, 18, (u, v) => { const a = v * 6.2832, r = 0.09 + 0.41 * u, h = 0.17 * Math.exp(-(((r - 0.2) / 0.09) ** 2)) - 0.16 * Math.exp(-((r / 0.13) ** 2)); return [Math.sin(a) * r, h, Math.cos(a) * r]; }, { color: (u) => { const k = smooth(0, 0.28, u); return [0.02 + 0.27 * k, 0.015 + 0.195 * k, 0.01 + 0.105 * k]; } }); hole.surface(3, 12, (u, v) => { const a = v * 6.2832, r = 0.1 * u + 0.001; return [Math.sin(a) * r, -0.05, Math.cos(a) * r]; }, { color: [0.012, 0.009, 0.007] });
  const pits: Spot[] = []; for (const s of strew(1300, -1, () => 0.9 + rand() * 1.3, 0.1, -0.02, 6)) { pits.push(s, { ...s, x: s.x + Math.sin(s.yaw) * (3 + s.size * 1.5), z: s.z + Math.cos(s.yaw) * (3 + s.size * 1.5), size: s.size * 0.85 }); }
  const valve = new Kit(0.7); valve.surface(9, 20, (u, v) => { const a = v * 6.2832, r = 0.02 + 0.98 * u; return [Math.sin(a) * 0.46 * r, 0.16 * Math.sqrt(Math.max(0, 1 - r ** 2.4)), Math.cos(a) * 0.5 * r]; }, { color: (u) => { const k = 0.6 + 0.4 * u - 0.3 * Math.pow(Math.abs(Math.cos(u * 24)), 8); return [0.44 * k, 0.34 * k, 0.21 * k]; } });
  things.push(new Lying(terrain, plain(hole), skin, many(420), pits, false), new Lying(terrain, plain(valve), skin, many(760), strew(11000, -1, () => 0.35 + rand() ** 2 * 0.7, 0.9, 0.02, 9), !low));
  for (const t of things) { group.add(t.mesh); if (t.mesh.material === skin) inView(t.mesh); } const lid = new Lid(), rain = new Rain(low ? 500 : 1300); group.add(lid.mesh, rain.sprite);
  // More of what fossils show beside them: bare, curling threads of Sinocylindra, thickest in the light near the river; bags set with thorny stars; and low discs with needles all round.
  const HATCH = { x: -170, z: 0 }, garden = new Garden(terrain), bed = [0.2, 0.17, 0.11] as [number, number, number], built = low ? 0.6 : 1, shade = (keep: (dim: number) => number, near = 900) => (r: () => number): [number, number] | null => { const a = r() * 6.283, d = Math.sqrt(r()) * (r() < 0.75 ? near : 2300), x = Math.cos(a) * d, z = Math.sin(a) * d; return r() < keep(dimness(x)) ? [x, z] : null; };
  const curls = beds(5181, { clumps: many(330), each: [3, 9], apart: 9, size: [2.2, 5.2], at: (r, i) => (i < 5 ? [HATCH.x + [8, -10, 14, -16, 3][i], HATCH.z + [7, 9, -9, -7, 18][i]] : shade((d) => 1 - 0.72 * d)(r)) });
  // Meadows of it close to the river, where the mud was bare for many body lengths.
  curls.push(...beds(5184, { clumps: many(520), each: [6, 16], apart: 13, size: [1.4, 4.6], mostly: 1.7, at: (r) => { const a = r() * 6.283, d = Math.sqrt(r()) * 760, x = Math.cos(a) * d, z = Math.sin(a) * d; return r() < (1 - dimness(x)) ** 1.4 ? [x, z] : null; } }));
  const thorny = beds(5182, { clumps: many(120), each: [1, 3], apart: 9, size: [6, 17], mostly: 1.8, at: shade((d) => 0.12 + 0.88 * d) }), discs = beds(5183, { clumps: many(230), each: [1, 5], apart: 10, size: [1.6, 3.4], tilt: 0.1, at: shade((d) => 0.25 + 0.75 * d) });
  garden.add([1, 2, 3].map((s) => shaped(threadweed(new Kit(built), s))), rooted(bed), many(420), curls, { id: 'sinocylindra', shadow: !low }).add([4, 5].map((s) => shaped(thornbag(new Kit(built), s, 0.115, 0.022))), rooted(bed, 0.35), many(46), thorny, { id: 'allonnia' }).add([6].map((s) => shaped(needledisc(new Kit(built), s))), rooted(bed, 0.15, 2), many(110), discs, { far: 0.8, id: 'chinachoia', shadow: !low }); garden.note('sinocylindra', weeds); group.add(garden.group);
  const cover = [...stems.map((s) => ({ x: s.x, z: s.z, r: 2.2, top: s.size })), ...weeds.map((s) => ({ x: s.x, z: s.z, r: s.size * 0.3 + 0.6, top: s.size * 0.8 })), ...curls.map((s) => ({ x: s.x, z: s.z, r: s.size * 0.3 + 0.5, top: s.size * 0.8 })), ...thorny.map((s) => ({ x: s.x, z: s.z, r: 2.2, top: s.size }))], sponges = stems.map((s) => ({ id: 'leptomitus', x: s.x, y: terrain.height(s.x, s.z) + s.size * 0.5, z: s.z, length: s.size }));
  const company = new DeltaCompany(new Dwellers(terrain, solids, low ? 0.55 : 1, low ? 0.72 : 1), new Lurkers(terrain, low ? 0.6 : 1, puff), cover, sponges), F = company.flood; let before = performance.now(), far = 0; lean.value.set(0, 0);
  return { group, obstacles, solids, company, garden,
    update(eye, me) { const now = performance.now(), dt = Math.min(0.05, (now - before) / 1000); before = now; const reach = clamp(150 * Math.pow(Math.max(0.5, me.scale), 0.6), 120, 560); things.forEach((t, i) => t.update(eye, i > 4 ? Math.min(reach, 170) : reach)); garden.update(eye, me, reach); company.lid = lid.update(eye, me.position, me.scale, F.cover * (1 - 0.6 * far), terrain.height(me.position.x, me.position.z)); rain.update(dt, eye, me.scale, F.murk * (1 - 0.55 * far)); far = damp(far, dimness(me.position.x), 2, dt); lean.value.set(0.12 + F.murk * 0.7, 0.1 * F.murk); },
    weather() { return { murk: clamp(0.05 * (1 - far) + F.murk * (0.4 - 0.14 * far)), dark: clamp(far * 0.34 + F.cover * 0.26), roar: F.roar, x: F.murk * (1 - far * 0.5) * 7, z: 0, warm: clamp(F.cover * 0.85 + F.murk * 0.2) * (1 - 0.35 * far), fall: F.murk * 3 }; } };
}
